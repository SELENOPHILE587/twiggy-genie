
import { PrismaClient, VegType } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

type RestaurantData = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
};

type DishData = {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
};

async function main() {
  const dataPath = path.resolve(
    process.cwd(),
    "../../dataset/raw"
  );

  const restaurants: RestaurantData[] = JSON.parse(
    fs.readFileSync(path.join(dataPath, "restaurants.json"), "utf-8")
  );

  const dishes: DishData[] = JSON.parse(
    fs.readFileSync(path.join(dataPath, "dishes.json"), "utf-8")
  );

  console.log(`Found ${restaurants.length} restaurants.`);
  console.log(`Found ${dishes.length} dishes.`);

  for (const restaurant of restaurants) {
    await prisma.restaurant.upsert({
      where: { id: restaurant.id },
      update: {
        name: restaurant.name,
        city: restaurant.city,
        cuisine: restaurant.cuisine,
        description: restaurant.description,
        lat: restaurant.lat,
        lng: restaurant.lng,
        rating: restaurant.rating,
        openHours: restaurant.open_hours,
        isOpen: restaurant.is_open,
        priceBand: restaurant.price_band,
      },
      create: {
        id: restaurant.id,
        name: restaurant.name,
        city: restaurant.city,
        cuisine: restaurant.cuisine,
        description: restaurant.description,
        lat: restaurant.lat,
        lng: restaurant.lng,
        rating: restaurant.rating,
        openHours: restaurant.open_hours,
        isOpen: restaurant.is_open,
        priceBand: restaurant.price_band,
      },
    });
  }

  console.log("Restaurants imported successfully.");

  for (const dish of dishes) {
    await prisma.dish.upsert({
      where: { id: dish.id },
      update: {
        restaurantId: dish.restaurant_id,
        name: dish.name,
        vegType: dish.veg_type as VegType,
        jainFriendly: dish.jain_friendly,
        spiceLevel: dish.spice_level,
        allergens: dish.allergens,
        price: dish.price,
        prepMinutes: dish.prep_minutes,
        rating: dish.rating,
      },
      create: {
        id: dish.id,
        restaurantId: dish.restaurant_id,
        name: dish.name,
        vegType: dish.veg_type as VegType,
        jainFriendly: dish.jain_friendly,
        spiceLevel: dish.spice_level,
        allergens: dish.allergens,
        price: dish.price,
        prepMinutes: dish.prep_minutes,
        rating: dish.rating,
      },
    });
  }

  console.log("Dishes imported successfully.");
}

main()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
