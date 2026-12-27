
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../../lib/auth";
import { getCoordinates } from "../../../../../lib/geocoding";


export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate user
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    // 2. Read confirmation ID and delivery address
    const body = await request.json();
    const { confirmationId, deliveryAddress, highValueConfirmed } = body;

    if (
      typeof confirmationId !== "string" ||
      !confirmationId.trim()
    ) {
      return NextResponse.json(
        { success: false, error: "Valid confirmation ID is required." },
        { status: 400 }
      );
    }

    const finalAddress =
      typeof deliveryAddress === "string" && deliveryAddress.trim()
        ? deliveryAddress.trim()
        : user.address;

    if (!finalAddress) {
      return NextResponse.json(
        {
          success: false,
          error: "Please provide a delivery address.",
        },
        { status: 400 }
      );
    }

    // 3. Validate confirmation and create order atomically
    const result = await prisma.$transaction(async (tx) => {
      const confirmation = await tx.orderConfirmation.findUnique({
        where: {
          id: confirmationId,
        },
        include: {
          cart: {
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
          },
        },
      });

      if (
        !confirmation ||
        confirmation.userId !== user.id ||
        confirmation.usedAt ||
        confirmation.expiresAt.getTime() <= Date.now()
      ) {
        throw new Error("INVALID_CONFIRMATION");
      }

      const cart = confirmation.cart;

      if (!cart.isActive || cart.items.length === 0) {
        throw new Error("CART_EMPTY_OR_INACTIVE");
      }

      const restaurant = cart.items[0].dish.restaurant;

      if (!restaurant.isOpen) {
        throw new Error("RESTAURANT_CLOSED");
      }

      if (
        cart.items.some(
          (item) => item.dish.restaurantId !== restaurant.id
        )
      ) {
        throw new Error("MULTIPLE_RESTAURANTS");
      }

      const totalAmount = cart.items.reduce(
        (total, item) => total + item.quantity * item.unitPrice,
        0
      );


// Get customer's delivery coordinates
const customerLocation = await getCoordinates(
  finalAddress,
  user.city
);

// Calculate straight-line distance using Haversine formula
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

const earthRadius = 6371;

const latDifference = toRadians(
  customerLocation.lat - restaurant.lat
);

const lngDifference = toRadians(
  customerLocation.lng - restaurant.lng
);

const a =
  Math.sin(latDifference / 2) ** 2 +
  Math.cos(toRadians(restaurant.lat)) *
    Math.cos(toRadians(customerLocation.lat)) *
    Math.sin(lngDifference / 2) ** 2;

const straightDistance =
  2 * earthRadius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

// Approximate road distance (30% longer than straight-line distance)
const roadDistance = straightDistance * 1.3;

// Estimated travel time at 25 km/hour
const travelMinutes = Math.ceil((roadDistance / 25) * 60);

// Preparation time: longest preparation time among ordered dishes
const preparationMinutes = Math.max(
  ...cart.items.map((item) => item.dish.prepMinutes)
);

// Final delivery ETA
const deliveryEtaMinutes = preparationMinutes + travelMinutes;
console.log("========== ETA DEBUG ==========");

console.log({
  deliveryAddress: finalAddress,

  customerLatitude: customerLocation.lat,
  customerLongitude: customerLocation.lng,

  restaurantName: restaurant.name,
  restaurantLatitude: restaurant.lat,
  restaurantLongitude: restaurant.lng,

  straightDistanceKm: straightDistance,
  roadDistanceKm: roadDistance,

  preparationMinutes,
  travelMinutes,
  deliveryEtaMinutes,
});

console.log("================================");


      // Require additional confirmation for orders above ₹2,000
if (totalAmount > 2000 && highValueConfirmed !== true) {
  throw new Error("HIGH_VALUE_CONFIRMATION_REQUIRED");
}

      // 4. Consume confirmation only once
      const consumed = await tx.orderConfirmation.updateMany({
        where: {
          id: confirmationId,
          userId: user.id,
          usedAt: null,
          expiresAt: {
            gt: new Date(),
          },
        },
        data: {
          usedAt: new Date(),
        },
      });

      if (consumed.count !== 1) {
        throw new Error("INVALID_CONFIRMATION");
      }

      // 5. Create order and its items
      const order = await tx.order.create({
        data: {
          userId: user.id,
          restaurantId: restaurant.id,
          status: "PLACED",
          totalAmount,
          deliveryAddress: finalAddress,
          deliveryEtaMinutes,
          items: {
            create: cart.items.map((item) => ({
              dishId: item.dishId,
              dishName: item.dish.name,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
            })),
          },
        },
        include: {
          items: true,
        },
      });

      // 6. Close the completed cart
      await tx.cart.update({
        where: {
          id: cart.id,
        },
        data: {
          isActive: false,
        },
      });

      return order;
    });

    return NextResponse.json({
      success: true,
      message: "Your order has been placed successfully.",
      order: result,
    });

  } catch (error) {
    console.error("Place order failed:", error);

    const errorMessage =
      error instanceof Error ? error.message : "";

    const errors: Record<string, { message: string; status: number }> = {
      INVALID_CONFIRMATION: {
        message: "Confirmation ID is invalid, expired, or already used.",
        status: 400,
      },
      CART_EMPTY_OR_INACTIVE: {
        message: "Your cart is empty or inactive.",
        status: 400,
      },
      RESTAURANT_CLOSED: {
        message: "The restaurant is currently closed.",
        status: 400,
      },
      MULTIPLE_RESTAURANTS: {
        message: "Your cart contains dishes from multiple restaurants.",
        status: 400,
      },
      HIGH_VALUE_CONFIRMATION_REQUIRED: {
  message: "Additional confirmation is required for orders above ₹2,000.",
  status: 400,
},
    };

    const knownError = errors[errorMessage];

    if (knownError) {
      return NextResponse.json(
        { success: false, error: knownError.message },
        { status: knownError.status }
      );
    }

    return NextResponse.json(
      { success: false, error: "Unable to place your order." },
      { status: 500 }
    );
  }
}