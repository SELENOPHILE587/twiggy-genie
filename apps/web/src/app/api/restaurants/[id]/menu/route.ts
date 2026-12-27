
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../../lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const restaurant = await prisma.restaurant.findUnique({
      where: {
        id,
      },
      include: {
        dishes: {
          orderBy: {
            rating: "desc",
          },
        },
      },
    });

    if (!restaurant) {
      return NextResponse.json(
        {
          success: false,
          error: "Restaurant not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        city: restaurant.city,
        cuisine: restaurant.cuisine,
        rating: restaurant.rating,
        isOpen: restaurant.isOpen,
      },
      totalDishes: restaurant.dishes.length,
      dishes: restaurant.dishes,
    });
  } catch (error) {
    console.error("Menu retrieval failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to retrieve restaurant menu.",
      },
      { status: 500 }
    );
  }
}
