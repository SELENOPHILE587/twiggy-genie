import { getAuthenticatedUser } from "../../../../../lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";


export async function POST(request: NextRequest) {
  try {
    if (process.env.NODE_ENV === "production") {
  return NextResponse.json(
    {
      success: false,
      error: "Order simulator is disabled in production.",
    },
    { status: 403 }
  );
    }

    const user = await getAuthenticatedUser(request);

    if (!user) {
        return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
        );
    }

    
    // Find orders that can advance
    const orders = await prisma.order.findMany({
      where: {
        status: {
          in: [
            "PLACED",
            "ACCEPTED",
            "PREPARING",
            "OUT_FOR_DELIVERY",
          ],
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    const updatedOrders = [];

    // Advance each order by one stage
    for (const order of orders) {
      let nextStatus:
        | "ACCEPTED"
        | "PREPARING"
        | "OUT_FOR_DELIVERY"
        | "DELIVERED";

      switch (order.status) {
        case "PLACED":
          nextStatus = "ACCEPTED";
          break;

        case "ACCEPTED":
          nextStatus = "PREPARING";
          break;

        case "PREPARING":
          nextStatus = "OUT_FOR_DELIVERY";
          break;

        case "OUT_FOR_DELIVERY":
          nextStatus = "DELIVERED";
          break;

        default:
          continue;
      }

      const result = await prisma.order.updateMany({
        where: {
          id: order.id,
          status: order.status,
        },
        data: {
          status: nextStatus,
        },
      });

      if (result.count === 1) {
        updatedOrders.push({
          orderId: order.id,
          previousStatus: order.status,
          currentStatus: nextStatus,
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Order status simulation completed.",
      updatedCount: updatedOrders.length,
      updatedOrders,
    });

  } catch (error) {
    console.error("Order simulator failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to simulate order statuses.",
      },
      { status: 500 }
    );
  }
}
