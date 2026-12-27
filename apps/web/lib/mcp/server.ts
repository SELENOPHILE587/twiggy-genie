import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { prisma } from "../prisma";
import { randomUUID } from "crypto";
import { getCoordinates } from "../geocoding";

export function createMcpServer(userId: string) {
  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0",
  });

  
  // TOOL 1: Search Restaurants
  server.registerTool(
    "search_restaurants",
    {
      description:
  "Search restaurants by city, cuisine, minimum rating, price band, vegetarian preference, maximum dish price, and estimated delivery ETA. A non-vegetarian user can order both vegetarian and non-vegetarian dishes. Set vegOnly to true only when the user explicitly requests vegetarian-only options or when their saved diet is VEG or JAIN. Never exclude vegetarian dishes merely because the user's saved diet is NONVEG.",
        inputSchema: {
        name: z.string().optional(),
        city: z.string().optional(),
        cuisine: z.string().optional(),
        minRating: z.number().min(0).max(5).optional(),
        priceBand: z.number().int().min(1).max(3).optional(),
        openOnly: z.boolean().optional(),
        vegOnly: z.boolean().optional(),
        maxPrice: z.number().positive().optional(),
        maxETA: z.number().int().positive().optional(),
        deliveryLat: z.number().min(-90).max(90).optional(),
        deliveryLng: z.number().min(-180).max(180).optional(),
      },
    },
    async ({
        name,
      city,
      cuisine,
      minRating,
      priceBand,
      openOnly,
      vegOnly,
      maxPrice,
      maxETA,
      deliveryLat,
      deliveryLng,
    }) => {
      // ETA filtering requires both delivery coordinates.
      if (
        (deliveryLat === undefined) !==
        (deliveryLng === undefined)
      ) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error:
                  "Both deliveryLat and deliveryLng must be provided together.",
              }),
            },
          ],
          isError: true,
        };
      }

      if (
        maxETA !== undefined &&
        (deliveryLat === undefined || deliveryLng === undefined)
      ) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error:
                  "Delivery coordinates are required when filtering by maxETA.",
              }),
            },
          ],
          isError: true,
        };
      }

      const dishWhere: any = {};

      if (vegOnly) {
        dishWhere.vegType = "veg";
      }

      if (maxPrice !== undefined) {
        dishWhere.price = { lte: maxPrice };
      }

      const hasDishFilters =
        vegOnly === true || maxPrice !== undefined;

      const restaurants = await prisma.restaurant.findMany({
        where: {
            ...(name && {
  name: { contains: name, mode: "insensitive" },
}),
          ...(city && {
            city: { contains: city, mode: "insensitive" },
          }),
          ...(cuisine && {
            cuisine: { contains: cuisine, mode: "insensitive" },
          }),
          ...(minRating !== undefined && {
            rating: { gt: minRating },
          }),
          ...(priceBand !== undefined && { priceBand }),
          ...(openOnly === true && { isOpen: true }),
          ...(hasDishFilters && {
            dishes: { some: dishWhere },
          }),
        },
        orderBy: {
          rating: "desc",
        },
        include: {
          _count: {
            select: { dishes: true },
          },
          dishes: {
            where: dishWhere,
            select: {
              prepMinutes: true,
            },
          },
        },
        take: 50,
      });

      // Calculate distance and estimated delivery time.
      const results = restaurants.map((restaurant) => {
        let estimatedETA: number | null = null;
        let travelMinutes: number | null = null;

        if (
          deliveryLat !== undefined &&
          deliveryLng !== undefined
        ) {
          const toRadians = (degrees: number) =>
            (degrees * Math.PI) / 180;

          const earthRadiusKm = 6371;

          const latDifference = toRadians(
            restaurant.lat - deliveryLat
          );

          const lngDifference = toRadians(
            restaurant.lng - deliveryLng
          );

          const a =
            Math.sin(latDifference / 2) ** 2 +
            Math.cos(toRadians(deliveryLat)) *
              Math.cos(toRadians(restaurant.lat)) *
              Math.sin(lngDifference / 2) ** 2;

          const centralAngle =
            2 *
            Math.atan2(
              Math.sqrt(a),
              Math.sqrt(1 - a)
            );

          const straightDistance =
            earthRadiusKm * centralAngle;

          // Approximate road distance as 1.3 times straight distance.
          const roadDistance = straightDistance * 1.3;

          travelMinutes = Math.ceil(
            (roadDistance / 25) * 60
          );

          const prepMinutes =
            restaurant.dishes.length > 0
              ? Math.min(
                  ...restaurant.dishes.map(
                    (dish) => dish.prepMinutes
                  )
                )
              : 0;

          estimatedETA = prepMinutes + travelMinutes;
        }

        return {
          id: restaurant.id,
          name: restaurant.name,
          city: restaurant.city,
          cuisine: restaurant.cuisine,
          rating: restaurant.rating,
          isOpen: restaurant.isOpen,
          priceBand: restaurant.priceBand,
          dishCount: restaurant._count.dishes,
          travelMinutes,
          estimatedETA,
        };
      });

      // Apply the maximum ETA filter after calculating delivery times.
      const filteredRestaurants =
        maxETA !== undefined
          ? results.filter(
              (restaurant) =>
                restaurant.estimatedETA !== null &&
                restaurant.estimatedETA <= maxETA
            )
          : results;

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                success: true,
                total: filteredRestaurants.length,
                restaurants: filteredRestaurants,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

    // TOOL 2: Get Restaurant Menu
  server.registerTool(
    "get_menu",
    {
      description:
        "Get the menu and restaurant details using a restaurant ID.",
      inputSchema: {
        restaurantId: z.string().min(1),
      },
    },
    async ({ restaurantId }) => {
      const restaurant = await prisma.restaurant.findUnique({
        where: {
          id: restaurantId,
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
        return {
          content: [
            {
              type: "text",
              text: "Restaurant not found.",
            },
          ],
          isError: true,
        };
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                success: true,
                restaurant: {
                  id: restaurant.id,
                  name: restaurant.name,
                  city: restaurant.city,
                  cuisine: restaurant.cuisine,
                  rating: restaurant.rating,
                  isOpen: restaurant.isOpen,
                  openHours: restaurant.openHours,
                },
                totalDishes: restaurant.dishes.length,
                dishes: restaurant.dishes.map((dish) => ({
                  id: dish.id,
                  name: dish.name,
                  vegType: dish.vegType,
                  jainFriendly: dish.jainFriendly,
                  spiceLevel: dish.spiceLevel,
                  allergens: dish.allergens,
                  price: dish.price,
                  prepMinutes: dish.prepMinutes,
                  rating: dish.rating,
                })),
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );
    // TOOL 3: Add Dish to Cart
  server.registerTool(
    "add_to_cart",
    {
      description:
        "Add a dish to the authenticated user's cart. Enforces dietary and allergen restrictions.",
      inputSchema: {
        dishId: z.string().min(1),
        quantity: z.number().int().min(1).max(20).default(1),
      },
    },
    async ({ dishId, quantity }) => {
      try {
        const result = await prisma.$transaction(async (tx) => {
          const user = await tx.user.findUnique({
            where: { id: userId },
          });

          if (!user) {
            throw new Error("Authenticated user not found.");
          }

          const dish = await tx.dish.findUnique({
            where: { id: dishId },
            include: { restaurant: true },
          });

          if (!dish) {
            throw new Error("Dish not found.");
          }

          if (!dish.restaurant.isOpen) {
            throw new Error("Restaurant is currently closed.");
          }

          // Dietary restrictions
          if (user.diet === "VEG" && dish.vegType !== "veg") {
            throw new Error("This dish does not match your vegetarian diet.");
          }

          if (
            user.diet === "JAIN" &&
            (dish.vegType !== "veg" || !dish.jainFriendly)
          ) {
            throw new Error("This dish does not match your Jain diet.");
          }

          if (
            user.diet === "EGGETARIAN" &&
            dish.vegType === "nonveg"
          ) {
            throw new Error("Non-vegetarian dishes are not allowed.");
          }

          // Allergen restrictions
          const userAllergens = user.allergens.map((a) =>
            a.trim().toLowerCase()
          );

          const dishAllergens = dish.allergens.map((a) =>
            a.trim().toLowerCase()
          );

          const matchedAllergens = dishAllergens.filter((a) =>
            userAllergens.includes(a)
          );

          if (matchedAllergens.length > 0) {
            throw new Error(
              `Allergen restriction: ${matchedAllergens.join(", ")}`
            );
          }

          // Find or create the user's active cart
          let cart = await tx.cart.findFirst({
            where: {
              userId,
              isActive: true,
            },
            include: {
              items: {
                include: {
                  dish: true,
                },
              },
            },
          });

          if (cart) {
            const differentRestaurant = cart.items.some(
              (item) =>
                item.dish.restaurantId !== dish.restaurantId
            );

            if (differentRestaurant) {
              throw new Error(
                "Your cart already contains items from another restaurant. Clear it before adding this dish."
              );
            }
          } else {
            cart = await tx.cart.create({
              data: {
                userId,
                isActive: true,
              },
              include: {
                items: {
                  include: {
                    dish: true,
                  },
                },
              },
            });
          }

          const existingItem = cart.items.find(
            (item) => item.dishId === dishId
          );

          if (existingItem && existingItem.quantity + quantity > 20) {
            throw new Error("Maximum quantity of 20 exceeded.");
          }

          if (existingItem) {
            await tx.cartItem.update({
              where: { id: existingItem.id },
              data: {
                quantity: {
                  increment: quantity,
                },
              },
            });
          } else {
            await tx.cartItem.create({
              data: {
                cartId: cart.id,
                dishId,
                quantity,
                unitPrice: dish.price,
              },
            });
          }

          return {
            cartId: cart.id,
            dish: dish.name,
            quantityAdded: quantity,
            unitPrice: dish.price,
            message: "Dish added to cart successfully.",
          };
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { success: true, ...result },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error:
                  error instanceof Error
                    ? error.message
                    : "Unable to add dish to cart.",
              }),
            },
          ],
          isError: true,
        };
      }
    }
  );

    // TOOL 4: View Cart
  server.registerTool(
    "view_cart",
    {
      description:
        "View the authenticated user's active cart, including dishes, quantities, and total amount.",
      inputSchema: {},
    },
    async () => {
      try {
        const cart = await prisma.cart.findFirst({
          where: {
            userId,
            isActive: true,
          },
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
        });

        if (!cart || cart.items.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: true,
                  message: "Your cart is empty.",
                  items: [],
                  totalItems: 0,
                  totalAmount: 0,
                }),
              },
            ],
          };
        }

        const items = cart.items.map((item) => ({
          dishId: item.dishId,
          dishName: item.dish.name,
          restaurantName: item.dish.restaurant.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          itemTotal: item.quantity * item.unitPrice,
        }));

        const totalItems = items.reduce(
          (sum, item) => sum + item.quantity,
          0
        );

        const totalAmount = items.reduce(
          (sum, item) => sum + item.itemTotal,
          0
        );

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  success: true,
                  cartId: cart.id,
                  items,
                  totalItems,
                  totalAmount,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error: "Unable to retrieve your cart.",
              }),
            },
          ],
          isError: true,
        };
      }
    }
  );

    // TOOL 5: Preview Order
  server.registerTool(
    "preview_order",
    {
      description:
        "Preview the authenticated user's order and generate a temporary confirmation ID. Does not place the order.",
      inputSchema: {},
    },
    async () => {
      try {
        const cart = await prisma.cart.findFirst({
          where: {
            userId,
            isActive: true,
          },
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
        });

        if (!cart || cart.items.length === 0) {
          throw new Error("Your cart is empty.");
        }

        const restaurant = cart.items[0].dish.restaurant;

        if (!restaurant.isOpen) {
          throw new Error("The restaurant is currently closed.");
        }

        const differentRestaurant = cart.items.some(
          (item) => item.dish.restaurantId !== restaurant.id
        );

        if (differentRestaurant) {
          throw new Error(
            "Your cart contains dishes from multiple restaurants."
          );
        }

        const user = await prisma.user.findUnique({
          where: { id: userId },
        });

        if (!user) {
          throw new Error("Authenticated user not found.");
        }

        // Revalidate dietary and allergen restrictions.
        for (const item of cart.items) {
          const dish = item.dish;

          if (
            user.diet === "VEG" &&
            dish.vegType !== "veg"
          ) {
            throw new Error(
              `Dietary restriction violation: ${dish.name}`
            );
          }

          if (
            user.diet === "JAIN" &&
            (dish.vegType !== "veg" || !dish.jainFriendly)
          ) {
            throw new Error(
              `Jain dietary restriction violation: ${dish.name}`
            );
          }

          if (
            user.diet === "EGGETARIAN" &&
            dish.vegType === "nonveg"
          ) {
            throw new Error(
              `Dietary restriction violation: ${dish.name}`
            );
          }

          const allergens = user.allergens.map((a) =>
            a.toLowerCase().trim()
          );

          const dishAllergens = dish.allergens.map((a) =>
            a.toLowerCase().trim()
          );

          if (
            dishAllergens.some((a) => allergens.includes(a))
          ) {
            throw new Error(
              `Allergen restriction violation: ${dish.name}`
            );
          }
        }

        const items = cart.items.map((item) => ({
          dishId: item.dishId,
          dishName: item.dish.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          itemTotal: item.quantity * item.unitPrice,
        }));

        const totalAmount = items.reduce(
          (sum, item) => sum + item.itemTotal,
          0
        );

        const confirmationId = randomUUID();

        const expiresAt = new Date(
          Date.now() + 5 * 60 * 1000
        );

        await prisma.orderConfirmation.create({
          data: {
            id: confirmationId,
            userId,
            cartId: cart.id,
            expiresAt,
          },
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  success: true,
                  restaurant: restaurant.name,
                  items,
                  totalItems: items.reduce(
                    (sum, item) => sum + item.quantity,
                    0
                  ),
                  totalAmount,
                  currency: "INR",
                  confirmationId,
                  expiresAt,
                  requiresConfirmation: true,
                  additionalConfirmationRequired:
                    totalAmount > 2000,
                  message:
                    "Review your order. Explicit user approval is required before placing it.",
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error:
                  error instanceof Error
                    ? error.message
                    : "Unable to preview order.",
              }),
            },
          ],
          isError: true,
        };
      }
    }
  );


    // TOOL 6: Place Order
  server.registerTool(
    "place_order",
    {
      description:
        "Place an order using a valid confirmation ID from preview_order. Requires explicit user approval. Orders above ₹2000 require additional confirmation.",
      inputSchema: {
        confirmationId: z.string().uuid(),
        deliveryAddress: z.string().min(5).optional(),
        highValueConfirmed: z.boolean().optional(),
      },
    },
    async ({ confirmationId, deliveryAddress, highValueConfirmed }) => {
      try {
        // Calculate delivery ETA before opening the transaction.
// This avoids holding a database transaction open during geocoding.

const preflightConfirmation = await prisma.orderConfirmation.findFirst({
  where: {
    id: confirmationId,
    userId,
    usedAt: null,
    expiresAt: { gt: new Date() },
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

if (!preflightConfirmation || preflightConfirmation.cart.items.length === 0) {
  throw new Error("Invalid confirmation or empty cart.");
}

const preflightUser = await prisma.user.findUnique({
  where: { id: userId },
});

if (!preflightUser) {
  throw new Error("Authenticated user not found.");
}

const preflightAddress =
  deliveryAddress?.trim() || preflightUser.address;

if (!preflightAddress || preflightAddress.trim().length < 5) {
  throw new Error("A valid delivery address is required.");
}

const preflightRestaurant =
  preflightConfirmation.cart.items[0].dish.restaurant;

const customerLocation = await getCoordinates(
  preflightAddress,
  preflightUser.city
);

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

const earthRadius = 6371;

const latDifference = toRadians(
  customerLocation.lat - preflightRestaurant.lat
);

const lngDifference = toRadians(
  customerLocation.lng - preflightRestaurant.lng
);

const a =
  Math.sin(latDifference / 2) ** 2 +
  Math.cos(toRadians(preflightRestaurant.lat)) *
    Math.cos(toRadians(customerLocation.lat)) *
    Math.sin(lngDifference / 2) ** 2;

const straightDistance =
  2 * earthRadius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

const roadDistance = straightDistance * 1.3;

const travelMinutes = Math.ceil((roadDistance / 25) * 60);

const preparationMinutes = Math.max(
  ...preflightConfirmation.cart.items.map(
    (item) => item.dish.prepMinutes
  )
);

const deliveryEtaMinutes = preparationMinutes + travelMinutes;
        const order = await prisma.$transaction(async (tx) => {
          const confirmation = await tx.orderConfirmation.findUnique({
            where: { id: confirmationId },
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

          if (!confirmation || confirmation.userId !== userId) {
            throw new Error("Invalid order confirmation.");
          }

          if (confirmation.usedAt) {
            throw new Error("This confirmation has already been used.");
          }

          if (confirmation.expiresAt <= new Date()) {
            throw new Error("Order confirmation has expired. Preview your order again.");
          }

          const cart = confirmation.cart;

          if (!cart.isActive || cart.items.length === 0) {
            throw new Error("Your cart is no longer active or is empty.");
          }

          const restaurant = cart.items[0].dish.restaurant;

          if (!restaurant.isOpen) {
            throw new Error("The restaurant is currently closed.");
          }

          if (
            cart.items.some(
              (item) => item.dish.restaurantId !== restaurant.id
            )
          ) {
            throw new Error("Your cart contains multiple restaurants.");
          }

          const user = await tx.user.findUnique({
            where: { id: userId },
          });

          if (!user) {
            throw new Error("Authenticated user not found.");
          }

          for (const item of cart.items) {
            const dish = item.dish;

            if (
              user.diet === "VEG" &&
              dish.vegType !== "veg"
            ) {
              throw new Error(`Vegetarian restriction: ${dish.name}`);
            }

            if (
              user.diet === "JAIN" &&
              (dish.vegType !== "veg" || !dish.jainFriendly)
            ) {
              throw new Error(`Jain restriction: ${dish.name}`);
            }

            if (
              user.diet === "EGGETARIAN" &&
              dish.vegType === "nonveg"
            ) {
              throw new Error(`Dietary restriction: ${dish.name}`);
            }

            const userAllergens = user.allergens.map((a) =>
              a.trim().toLowerCase()
            );

            const dishAllergens = dish.allergens.map((a) =>
              a.trim().toLowerCase()
            );

            if (
              dishAllergens.some((a) => userAllergens.includes(a))
            ) {
              throw new Error(`Allergen restriction: ${dish.name}`);
            }
          }

          const totalAmount = cart.items.reduce(
            (sum, item) => sum + item.quantity * item.unitPrice,
            0
          );

          if (totalAmount > 2000 && highValueConfirmed !== true) {
            throw new Error(
              "This order exceeds ₹2000. Obtain additional explicit user confirmation before placing it."
            );
          }

          const address = deliveryAddress?.trim() || user.address;
          if (address !== preflightAddress) {
  throw new Error(
    "Delivery address changed during order placement. Please preview your order again."
  );
}

          if (!address || address.trim().length < 5) {
            throw new Error(
              "A valid delivery address is required."
            );
          }

          // Atomically mark confirmation as used.
          const claimed = await tx.orderConfirmation.updateMany({
            where: {
              id: confirmationId,
              userId,
              usedAt: null,
              expiresAt: { gt: new Date() },
            },
            data: {
              usedAt: new Date(),
            },
          });

          if (claimed.count !== 1) {
            throw new Error(
              "Confirmation is invalid, expired, or already used."
            );
          }

          const createdOrder = await tx.order.create({
            data: {
              userId,
              restaurantId: restaurant.id,
              status: "PLACED",
              totalAmount,
              deliveryAddress: address,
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
              restaurant: true,
            },
          });

          await tx.cart.update({
            where: { id: cart.id },
            data: { isActive: false },
          });

          return createdOrder;
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  success: true,
                  message: "Your order has been placed successfully.",
                  orderId: order.id,
                  status: order.status,
                  restaurant: order.restaurant.name,
                  totalAmount: order.totalAmount,
                  deliveryAddress: order.deliveryAddress,
                  items: order.items,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error:
                  error instanceof Error
                    ? error.message
                    : "Unable to place order.",
              }),
            },
          ],
          isError: true,
        };
      }
    }
  );

    // TOOL 7: Track Order
  server.registerTool(
    "track_order",
    {
      description:
        "Track an order using its order ID. Only returns orders belonging to the authenticated user.",
      inputSchema: {
        orderId: z.string().uuid(),
      },
    },
    async ({ orderId }) => {
      try {
        const order = await prisma.order.findFirst({
          where: {
            id: orderId,
            userId,
          },
          include: {
            restaurant: {
              select: {
                name: true,
                city: true,
              },
            },
            items: true,
          },
        });

        if (!order) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: false,
                  error: "Order not found.",
                }),
              },
            ],
            isError: true,
          };
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  success: true,
                  orderId: order.id,
                  status: order.status,
                  restaurant: order.restaurant.name,
                  city: order.restaurant.city,
                  totalAmount: order.totalAmount,
                  deliveryAddress: order.deliveryAddress,
                  deliveryEtaMinutes: order.deliveryEtaMinutes,
                  items: order.items.map((item) => ({
                    dishName: item.dishName,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                  })),
                  createdAt: order.createdAt,
                  updatedAt: order.updatedAt,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error: "Unable to track order.",
              }),
            },
          ],
          isError: true,
        };
      }
    }
  );

    // TOOL 8: Cancel Order
  server.registerTool(
    "cancel_order",
    {
      description:
        "Cancel an order belonging to the authenticated user. Only PLACED and ACCEPTED orders can be cancelled.",
      inputSchema: {
        orderId: z.string().uuid(),
      },
    },
    async ({ orderId }) => {
      try {
        const order = await prisma.order.findFirst({
          where: {
            id: orderId,
            userId,
          },
        });

        if (!order) {
          throw new Error("Order not found.");
        }

        if (
          order.status !== "PLACED" &&
          order.status !== "ACCEPTED"
        ) {
          throw new Error(
            `Order cannot be cancelled because its status is ${order.status}.`
          );
        }

        const result = await prisma.order.updateMany({
          where: {
            id: orderId,
            userId,
            status: order.status,
          },
          data: {
            status: "CANCELLED",
          },
        });

        if (result.count !== 1) {
          throw new Error(
            "Order status changed. Please check the order again."
          );
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                message: "Order cancelled successfully.",
                orderId,
                status: "CANCELLED",
              }),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error:
                  error instanceof Error
                    ? error.message
                    : "Unable to cancel order.",
              }),
            },
          ],
          isError: true,
        };
      }
    }
  );


  // TOOL 9: Clear Cart
  server.registerTool(
    "clear_cart",
    {
      description:
        "Clear all items from the authenticated user's active cart. Call this tool only after the user has explicitly confirmed that they want to clear their cart. Invalidates unused order confirmations associated with that cart.",
      inputSchema: {},
    },
    async () => {
      try {
        const result = await prisma.$transaction(async (tx) => {
          // Find the authenticated user's active cart
          const cart = await tx.cart.findFirst({
            where: {
              userId,
              isActive: true,
            },
            include: {
              items: true,
            },
          });

          // Handle missing or already empty cart
          if (!cart || cart.items.length === 0) {
            return {
              success: true,
              message: "Your cart is already empty.",
              removedItems: 0,
              totalItems: 0,
              totalAmount: 0,
            };
          }

          // Delete all items from this cart
          const deleted = await tx.cartItem.deleteMany({
            where: {
              cartId: cart.id,
            },
          });

          // Invalidate unused order confirmations
          await tx.orderConfirmation.updateMany({
            where: {
              userId,
              cartId: cart.id,
              usedAt: null,
            },
            data: {
              usedAt: new Date(),
            },
          });

          return {
            success: true,
            message: "Your cart has been cleared successfully.",
            cartId: cart.id,
            removedItems: deleted.count,
            totalItems: 0,
            totalAmount: 0,
          };
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error:
                  error instanceof Error
                    ? error.message
                    : "Unable to clear your cart.",
              }),
            },
          ],
          isError: true,
        };
      }
    }
  );

  return server;
}