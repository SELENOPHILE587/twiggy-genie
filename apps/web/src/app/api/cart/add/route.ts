
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../../lib/auth";

export async function POST(request: NextRequest) {
  try {
    // Step 1: Authenticate user
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    // Step 2: Read request body
    const body = await request.json();
    const { dishId, quantity } = body;

    if (
      typeof dishId !== "string" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid dish ID or quantity." },
        { status: 400 }
      );
    }

    // Step 3: Find dish and restaurant
    const dish = await prisma.dish.findUnique({
      where: { id: dishId },
      include: { restaurant: true },
    });

    if (!dish) {
      return NextResponse.json(
        { success: false, error: "Dish not found." },
        { status: 404 }
      );
    }

    // Step 4: Check restaurant availability
    if (!dish.restaurant.isOpen) {
      return NextResponse.json(
        { success: false, error: "Restaurant is closed." },
        { status: 400 }
      );
    }

    // Step 5: Check diet restrictions
    if (
      user.diet === "VEG" &&
      dish.vegType !== "veg"
    ) {
      return NextResponse.json(
        { success: false, error: "This dish does not match your vegetarian diet." },
        { status: 403 }
      );
    }

    if (
      user.diet === "JAIN" &&
      (!dish.jainFriendly || dish.vegType !== "veg")
    ) {
      return NextResponse.json(
        { success: false, error: "This dish is not suitable for a Jain diet." },
        { status: 403 }
      );
    }

    if (
      user.diet === "EGGETARIAN" &&
      dish.vegType === "nonveg"
    ) {
      return NextResponse.json(
        { success: false, error: "This dish does not match your eggetarian diet." },
        { status: 403 }
      );
    }

    // Step 6: Check allergens
const userAllergens = user.allergens.map((a: string) =>
  a.toLowerCase()
);

const dishAllergens = dish.allergens.map((a: string) =>
  a.toLowerCase()
);

const matchingAllergens = userAllergens.filter((a: string) =>
  dishAllergens.includes(a)
);

    if (matchingAllergens.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Dish contains your declared allergens.",
          matchingAllergens,
        },
        { status: 403 }
      );
    }

    // Step 7: Find or create active cart
    const result = await prisma.$transaction(async (tx) => {
      let cart = await tx.cart.findFirst({
        where: {
          userId: user.id,
          isActive: true,
        },
        include: { items: true },
      });

      if (cart && cart.items.length > 0) {
        const existingDish = await tx.dish.findUnique({
          where: { id: cart.items[0].dishId },
        });

        if (
          existingDish &&
          existingDish.restaurantId !== dish.restaurantId
        ) {
          throw new Error("CART_RESTAURANT_MISMATCH");
        }
      }

      if (!cart) {
        cart = await tx.cart.create({
          data: {
            userId: user.id,
          },
          include: { items: true },
        });
      }

      // Prevent cart modification while an order confirmation is pending.
const pendingConfirmation = await tx.orderConfirmation.findFirst({
  where: {
    cartId: cart.id,
    userId: user.id,
    usedAt: null,
    expiresAt: {
      gt: new Date(),
    },
  },
});

if (pendingConfirmation) {
  throw new Error("PENDING_ORDER_CONFIRMATION");
}

      const existingItem = cart.items.find(
        (item) => item.dishId === dishId
      );

      let cartItem;

      if (existingItem) {
        const newQuantity = existingItem.quantity + quantity;

        if (newQuantity > 20) {
          throw new Error("MAX_QUANTITY_EXCEEDED");
        }

        cartItem = await tx.cartItem.update({
          where: { id: existingItem.id },
          data: { quantity: newQuantity },
        });
      } else {
        cartItem = await tx.cartItem.create({
          data: {
            cartId: cart.id,
            dishId,
            quantity,
            unitPrice: dish.price,
          },
        });
      }

      return { cartId: cart.id, cartItem };
    });

    return NextResponse.json({
      success: true,
      message: "Dish added to cart successfully.",
      ...result,
    });

  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "CART_RESTAURANT_MISMATCH") {
        return NextResponse.json(
          {
            success: false,
            error: "Your cart already contains dishes from another restaurant.",
          },
          { status: 400 }
        );
      }

      if (error.message === "PENDING_ORDER_CONFIRMATION") {
  return NextResponse.json(
    {
      success: false,
      error: "Your order has a pending confirmation. Please place the order or wait for the confirmation to expire.",
    },
    { status: 409 }
  );
}

      if (error.message === "MAX_QUANTITY_EXCEEDED") {
        return NextResponse.json(
          {
            success: false,
            error: "Maximum quantity of 20 exceeded.",
          },
          { status: 400 }
        );
      }
    }

    console.error("Add to cart failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to add dish to cart." },
      { status: 500 }
    );
  }
}
