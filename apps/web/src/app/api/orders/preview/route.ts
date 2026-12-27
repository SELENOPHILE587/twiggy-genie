
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "../../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../../lib/auth";

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate the user
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    // 2. Find the user's active cart
    const cart = await prisma.cart.findFirst({
      where: {
        userId: user.id,
        isActive: true,
      },
      include: {
        items: {
          include: {
            dish: {
              include: {
                restaurant: true,
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Your cart is empty." },
        { status: 400 }
      );
    }

    // 3. Ensure all dishes belong to one restaurant
    const restaurantIds = [
      ...new Set(cart.items.map((item) => item.dish.restaurantId)),
    ];

    if (restaurantIds.length !== 1) {
      return NextResponse.json(
        {
          success: false,
          error: "Your cart must contain dishes from one restaurant.",
        },
        { status: 400 }
      );
    }

    const restaurant = cart.items[0].dish.restaurant;

    if (!restaurant.isOpen) {
      return NextResponse.json(
        {
          success: false,
          error: "This restaurant is currently closed.",
        },
        { status: 400 }
      );
    }

    // 4. Calculate order total
    const items = cart.items.map((item) => ({
      dishId: item.dishId,
      dishName: item.dish.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      itemTotal: item.quantity * item.unitPrice,
    }));

    const totalAmount = items.reduce(
      (total, item) => total + item.itemTotal,
      0
    );
    const additionalConfirmationRequired = totalAmount > 2000;

    // 5. Generate confirmation ID
    const confirmationId = randomUUID();

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await prisma.orderConfirmation.create({
      data: {
        id: confirmationId,
        userId: user.id,
        cartId: cart.id,
        expiresAt,
      },
    });

    // 6. Return order preview
    return NextResponse.json({
      success: true,
      message: "Order preview generated. Please confirm before placing the order.",
      confirmationId,
      expiresAt,
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
      },
      items,
      totalItems: items.reduce(
        (total, item) => total + item.quantity,
        0
      ),
      totalAmount,
      requiresConfirmation: true,
      additionalConfirmationRequired,
    });

  } catch (error) {
    console.error("Order preview failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to generate order preview.",
      },
      { status: 500 }
    );
  }
}
