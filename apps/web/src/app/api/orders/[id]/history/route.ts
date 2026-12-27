import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../../../lib/auth";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    const { id } = await params;

    if (!id || !id.trim()) {
      return NextResponse.json(
        { success: false, error: "Valid order ID is required." },
        { status: 400 }
      );
    }

    const result = await prisma.order.updateMany({
      where: {
        id,
        userId: user.id,
        historyDeletedAt: null,
      },
      data: {
        historyDeletedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      return NextResponse.json(
        { success: false, error: "Order not found in your history." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Order removed from history successfully.",
      orderId: id,
    });
  } catch (error) {
    console.error("Order history deletion failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to delete order history." },
      { status: 500 }
    );
  }
}