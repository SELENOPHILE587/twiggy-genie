
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../../lib/auth";
import { getCoordinates } from "../../../../../lib/geocoding";

export async function GET(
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

    // 3. Find order belonging to this user
    const order = await prisma.order.findFirst({
      where: {
        id,
        userId: user.id,
      },
      include: {
  restaurant: {
    select: {
      id: true,
      name: true,
      city: true,
      cuisine: true,
      lat: true,
      lng: true,
    },
  },
  items: {
    include: {
      dish: {
        select: {
          prepMinutes: true,
        },
      },
    },
  },
  user: {
    select: {
      city: true,
    },
  },
},
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Order not found." },
        { status: 404 }
      );
    }

    // 4. Calculate elapsed time
    const now = new Date();

    const elapsedMilliseconds =
      now.getTime() - order.createdAt.getTime();

    const elapsedMinutes = Math.max(
      0,
      elapsedMilliseconds / 60000
    );

    // Use the ETA calculated and saved during order placement
let totalEta = order.deliveryEtaMinutes;

if (totalEta === null) {
  console.log("Repairing missing delivery ETA:", order.id);

  const customerLocation = await getCoordinates(
    order.deliveryAddress,
    order.user.city
  );

  const toRadians = (degrees: number) =>
    (degrees * Math.PI) / 180;

  const earthRadius = 6371;

  const latDifference = toRadians(
    customerLocation.lat - order.restaurant.lat
  );

  const lngDifference = toRadians(
    customerLocation.lng - order.restaurant.lng
  );

  const a =
    Math.sin(latDifference / 2) ** 2 +
    Math.cos(toRadians(order.restaurant.lat)) *
      Math.cos(toRadians(customerLocation.lat)) *
      Math.sin(lngDifference / 2) ** 2;

  const straightDistance =
    2 *
    earthRadius *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const roadDistance = straightDistance * 1.3;

  const travelMinutes = Math.ceil(
    (roadDistance / 25) * 60
  );

  const preparationMinutes = Math.max(
    ...order.items.map((item) => item.dish.prepMinutes)
  );

  totalEta = preparationMinutes + travelMinutes;

  await prisma.order.update({
    where: { id: order.id },
    data: {
      deliveryEtaMinutes: totalEta,
    },
  });

  console.log("Repaired delivery ETA:", {
    orderId: order.id,
    deliveryEtaMinutes: totalEta,
  });
}



    // 5. Calculate estimated delivery time
    const estimatedDeliveryAt = new Date(
      order.createdAt.getTime() + totalEta * 60000
    );

    const remainingMinutes = Math.max(
      0,
      Math.ceil(totalEta - elapsedMinutes)
    );

    // 6. Automatically calculate order status
    let calculatedStatus = order.status;

    if (order.status !== "CANCELLED" &&
        order.status !== "DELIVERED") {

      const placedTime = totalEta * 0.05;
      const acceptedTime = totalEta * 0.15;
      const preparationTime = totalEta * 0.80;

      if (elapsedMinutes < placedTime) {
        calculatedStatus = "PLACED";
      } else if (elapsedMinutes < acceptedTime) {
        calculatedStatus = "ACCEPTED";
      } else if (elapsedMinutes < preparationTime) {
        calculatedStatus = "PREPARING";
      } else if (elapsedMinutes < totalEta) {
        calculatedStatus = "OUT_FOR_DELIVERY";
      } else {
        calculatedStatus = "DELIVERED";
      }
    }

    // 7. Prevent status from moving backwards
    const statusPriority: Record<string, number> = {
      PLACED: 1,
      ACCEPTED: 2,
      PREPARING: 3,
      OUT_FOR_DELIVERY: 4,
      DELIVERED: 5,
      CANCELLED: 6,
    };

    const currentPriority =
      statusPriority[order.status] ?? 0;

    const calculatedPriority =
      statusPriority[calculatedStatus] ?? 0;

    if (
      order.status !== "CANCELLED" &&
      calculatedPriority > currentPriority
    ) {
      // 8. Save the new status in the database
      await prisma.order.updateMany({
        where: {
          id: order.id,
          userId: user.id,
          status: order.status,
        },
        data: {
          status: calculatedStatus,
        },
      });
    }

    // Return the effective status, preserving any existing
    // status that is already further along.
    const effectiveStatus =
      calculatedPriority > currentPriority
        ? calculatedStatus
        : order.status;

    // 9. Return live tracking information
    return NextResponse.json({
      success: true,
      message: "Order tracking information retrieved successfully.",

      order: {
        id: order.id,
        status: effectiveStatus,

        restaurant: order.restaurant,

        items: order.items.map((item) => ({
          dishId: item.dishId,
          dishName: item.dishName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          itemTotal: item.quantity * item.unitPrice,
        })),

        totalAmount: order.totalAmount,
        deliveryAddress: order.deliveryAddress,
        deliveryEtaMinutes: totalEta,
        remainingEtaMinutes:
          effectiveStatus === "DELIVERED" ||
          effectiveStatus === "CANCELLED"
            ? 0
            : remainingMinutes,

        estimatedDeliveryAt,

        elapsedMinutes: Math.floor(elapsedMinutes),

        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
    });

  } catch (error) {
    console.error("Order tracking failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to track order.",
      },
      { status: 500 }
    );
  }
}
