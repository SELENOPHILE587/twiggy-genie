
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../../lib/prisma";

// Calculate distance between two geographic coordinates
function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
) {
  const earthRadius = 6371;

  const toRadians = (degrees: number) =>
    (degrees * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;

  return (
    2 *
    earthRadius *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    const city = searchParams.get("city");
    const cuisine = searchParams.get("cuisine");
    const minRatingParam = searchParams.get("minRating");
    const priceBandParam = searchParams.get("priceBand");
    const openOnly = searchParams.get("openOnly");
    const vegOnlyParam = searchParams.get("vegOnly");
    const maxPriceParam = searchParams.get("maxPrice");
    const maxETAParam = searchParams.get("maxETA");

    const deliveryLatParam = searchParams.get("deliveryLat");
    const deliveryLngParam = searchParams.get("deliveryLng");

    const minRating =
      minRatingParam !== null ? Number(minRatingParam) : undefined;

    const priceBand =
      priceBandParam !== null ? Number(priceBandParam) : undefined;

    const maxPrice =
      maxPriceParam !== null ? Number(maxPriceParam) : undefined;

    const maxETA =
      maxETAParam !== null ? Number(maxETAParam) : undefined;

    const deliveryLat =
      deliveryLatParam !== null ? Number(deliveryLatParam) : undefined;

    const deliveryLng =
      deliveryLngParam !== null ? Number(deliveryLngParam) : undefined;

    const vegOnly = vegOnlyParam === "true";

    // Validate filters
    if (
      (minRating !== undefined &&
        (!Number.isFinite(minRating) ||
          minRating < 0 ||
          minRating > 5)) ||

      (priceBand !== undefined &&
        (!Number.isInteger(priceBand) ||
          priceBand < 1 ||
          priceBand > 3)) ||

      (maxPrice !== undefined &&
        (!Number.isInteger(maxPrice) || maxPrice <= 0)) ||

      (maxETA !== undefined &&
        (!Number.isInteger(maxETA) || maxETA <= 0)) ||

      (vegOnlyParam !== null &&
        vegOnlyParam !== "true" &&
        vegOnlyParam !== "false") ||

      (openOnly !== null &&
        openOnly !== "true" &&
        openOnly !== "false")
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid search filters." },
        { status: 400 }
      );
    }

    // Validate delivery coordinates
    const hasCoordinates =
      deliveryLatParam !== null || deliveryLngParam !== null;

    if (
      hasCoordinates &&
      (
        deliveryLatParam === null ||
        deliveryLngParam === null ||
        !Number.isFinite(deliveryLat) ||
        !Number.isFinite(deliveryLng) ||
        deliveryLat! < -90 ||
        deliveryLat! > 90 ||
        deliveryLng! < -180 ||
        deliveryLng! > 180
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Provide valid delivery latitude and longitude together.",
        },
        { status: 400 }
      );
    }

    if (maxETA !== undefined && !hasCoordinates) {
      return NextResponse.json(
        {
          success: false,
          error: "Delivery coordinates are required for ETA filtering.",
        },
        { status: 400 }
      );
    }

    // Build dish filters
    const dishWhere: Prisma.DishWhereInput = {};

    if (vegOnly) {
      dishWhere.vegType = "veg";
    }

    if (maxPrice !== undefined) {
      dishWhere.price = {
        lte: maxPrice,
      };
    }

    const hasDishFilters =
      vegOnly || maxPrice !== undefined;

    // Search restaurants
    const restaurants = await prisma.restaurant.findMany({
      where: {
        ...(city && {
          city: {
            contains: city,
            mode: "insensitive",
          },
        }),

        ...(cuisine && {
          cuisine: {
            contains: cuisine,
            mode: "insensitive",
          },
        }),

        ...(minRating !== undefined && {
          rating: {
            gte: minRating,
          },
        }),

        ...(priceBand !== undefined && {
          priceBand,
        }),

        ...(openOnly === "true" && {
          isOpen: true,
        }),

        ...(hasDishFilters && {
          dishes: {
            some: dishWhere,
          },
        }),
      },

      orderBy: {
        rating: "desc",
      },

      include: {
        _count: {
          select: {
            dishes: true,
          },
        },

        dishes: {
          where: dishWhere,
          select: {
            prepMinutes: true,
          },
        },
      },
    });

    // Calculate ETA and apply ETA filter
    const results = restaurants
      .map((restaurant) => {
        let estimatedETA: number | null = null;

        if (
          deliveryLat !== undefined &&
          deliveryLng !== undefined
        ) {
          const distance = calculateDistance(
            restaurant.lat,
            restaurant.lng,
            deliveryLat,
            deliveryLng
          );

          // Approximate road distance as 1.3 times straight-line distance
          const roadDistance = distance * 1.3;

          // Assume average delivery speed of 25 km/hour
          const travelMinutes = Math.ceil(
            (roadDistance / 25) * 60
          );

          const preparationMinutes =
            restaurant.dishes.length > 0
              ? Math.min(
                  ...restaurant.dishes.map(
                    (dish) => dish.prepMinutes
                  )
                )
              : 0;

          estimatedETA = preparationMinutes + travelMinutes;
        }

        return {
          id: restaurant.id,
          name: restaurant.name,
          city: restaurant.city,
          cuisine: restaurant.cuisine,
          description: restaurant.description,
          rating: restaurant.rating,
          isOpen: restaurant.isOpen,
          priceBand: restaurant.priceBand,
          openHours: restaurant.openHours,
          dishCount: restaurant._count.dishes,
          matchingDishCount: restaurant.dishes.length,
          estimatedETA,
        };
      })
      .filter((restaurant) =>
        maxETA === undefined ||
        (restaurant.estimatedETA !== null &&
          restaurant.estimatedETA <= maxETA)
      );

    return NextResponse.json({
      success: true,
      total: results.length,
      filters: {
        city,
        cuisine,
        minRating,
        priceBand,
        openOnly,
        vegOnly,
        maxPrice,
        maxETA,
      },
      restaurants: results,
    });

  } catch (error) {
    console.error("Restaurant search failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to search restaurants.",
      },
      { status: 500 }
    );
  }
}
