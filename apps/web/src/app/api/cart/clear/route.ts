
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../../lib/auth";

export async function DELETE(request: NextRequest) {
  try {
    // 1. Authenticate the user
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
    });

    // 3. Handle missing cart
    if (!cart) {
      return NextResponse.json({
        success: true,
        message: "Your cart is already empty.",
        items: [],
        totalItems: 0,
        totalAmount: 0,
      });
    }

    // 4. Delete all items from this user's active cart
    await prisma.cartItem.deleteMany({
      where: {
        cartId: cart.id,
      },
    });

    // 5. Return the cleared cart
    return NextResponse.json({
      success: true,
      message: "Your cart has been cleared successfully.",
      cartId: cart.id,
      items: [],
      totalItems: 0,
      totalAmount: 0,
    });

  } catch (error) {
    console.error("Clear cart failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to clear your cart.",
      },
      { status: 500 }
    );
  }
}
