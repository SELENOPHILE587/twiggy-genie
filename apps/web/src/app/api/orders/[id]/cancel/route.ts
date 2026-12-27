
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../../../lib/auth";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 1. Authenticate user
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    // 2. Get order ID
    const { id } = await params;

    if (!id || !id.trim()) {
      return NextResponse.json(
        { success: false, error: "Valid order ID is required." },
        { status: 400 }
      );
    }

    // 3. Find the user's order
    const order = await prisma.order.findFirst({
      where: {
        id,
        userId: user.id,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Order not found." },
        { status: 404 }
      );
    }

    // 4. Check cancellation eligibility
    if (
      order.status !== "PLACED" &&
      order.status !== "ACCEPTED"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `Order cannot be cancelled because its status is ${order.status}.`,
        },
        { status: 400 }
      );
    }

    // 5. Cancel the order safely
    const result = await prisma.order.updateMany({
      where: {
        id,
        userId: user.id,
        status: order.status,
      },
      data: {
        status: "CANCELLED",
      },
    });

    if (result.count !== 1) {
      return NextResponse.json(
        {
          success: false,
          error: "Order status changed. Please check the latest order status.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Order cancelled successfully.",
      orderId: id,
      status: "CANCELLED",
    });

  } catch (error) {
    console.error("Order cancellation failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to cancel order." },
      { status: 500 }
    );
  }
}
