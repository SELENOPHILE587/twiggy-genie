
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../lib/auth";

export async function GET(request: NextRequest) {
  try {
    // 1. Authenticate user
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized.",
        },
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
            dish: true,
          },
        },
      },
    });

    // 3. Return an empty cart if none exists
    if (!cart || cart.items.length === 0) {
      return NextResponse.json({
        success: true,
        message: "Your cart is empty.",
        cartId: cart?.id ?? null,
        items: [],
        totalItems: 0,
        totalAmount: 0,
      });
    }

    // 4. Format cart items
    const items = cart.items.map((item) => ({
      dishId: item.dishId,
      dishName: item.dish.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      itemTotal: item.quantity * item.unitPrice,
    }));

    // 5. Calculate totals
    const totalItems = items.reduce(
      (total, item) => total + item.quantity,
      0
    );

    const totalAmount = items.reduce(
      (total, item) => total + item.itemTotal,
      0
    );

    // 6. Return cart details
    return NextResponse.json({
      success: true,
      cartId: cart.id,
      items,
      totalItems,
      totalAmount,
    });

  } catch (error) {
    console.error("View cart failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to retrieve cart.",
      },
      { status: 500 }
    );
  }
}
