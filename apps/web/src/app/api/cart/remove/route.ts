
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../../lib/auth";

export async function DELETE(request: NextRequest) {
  try {
    // Step 1: Authenticate user
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    // Step 2: Read dish ID
    const body = await request.json();
    const { dishId } = body;

    if (typeof dishId !== "string" || !dishId.trim()) {
      return NextResponse.json(
        { success: false, error: "Valid dish ID is required." },
        { status: 400 }
      );
    }

    // Step 3: Find user's active cart
    const cart = await prisma.cart.findFirst({
      where: {
        userId: user.id,
        isActive: true,
      },
    });

    if (!cart) {
      return NextResponse.json(
        { success: false, error: "Cart not found." },
        { status: 404 }
      );
    }

    // Step 4: Find item belonging to this cart
    const cartItem = await prisma.cartItem.findUnique({
      where: {
        cartId_dishId: {
          cartId: cart.id,
          dishId,
        },
      },
    });

    if (!cartItem) {
      return NextResponse.json(
        { success: false, error: "Dish not found in your cart." },
        { status: 404 }
      );
    }

    // Step 5: Remove item
    await prisma.cartItem.delete({
      where: {
        id: cartItem.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Dish removed from cart successfully.",
      removedDishId: dishId,
    });

  } catch (error) {
    console.error("Remove from cart failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to remove dish from cart." },
      { status: 500 }
    );
  }
}
