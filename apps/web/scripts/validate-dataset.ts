
import fs from "node:fs";
import path from "node:path";

// 1. Locate our dataset folder
const DATASET_DIR = path.resolve(
  process.cwd(),
  "../../dataset/raw"
);

// 2. Read a JSON file
function readJson(filename: string): any {
  const filePath = path.join(DATASET_DIR, filename);

  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, "utf-8");

  return JSON.parse(content);
}

// 3. Check that the JSON contains an array
function getArray(data: any, filename: string): any[] {
  if (!Array.isArray(data)) {
    throw new Error(
      `${filename} must contain a JSON array at its root.`
    );
  }

  return data;
}

// 4. Check whether a field is missing
function hasValue(value: any): boolean {
  return value !== undefined &&
    value !== null &&
    value !== "";
}

// 5. Print validation results
let passed = 0;
let failed = 0;

function check(
  description: string,
  condition: boolean
) {
  if (condition) {
    console.log(`PASS: ${description}`);
    passed++;
  } else {
    console.log(`FAIL: ${description}`);
    failed++;
  }
}

console.log("\n================================");
console.log("       TWIGGY GENIE");
console.log("      DATA VALIDATION");
console.log("================================\n");

try {
  // Load the three JSON datasets
  const restaurants = getArray(
    readJson("restaurants.json"),
    "restaurants.json"
  );

  const dishes = getArray(
    readJson("dishes.json"),
    "dishes.json"
  );

  const intents = getArray(
    readJson("intents.json"),
    "intents.json"
  );

  console.log("DATASET COUNTS");
  console.log("-------------------------------");
  console.log("Restaurants:", restaurants.length);
  console.log("Dishes:", dishes.length);
  console.log("Intents:", intents.length);

  // Check dataset sizes
  check(
    "120 restaurants available",
    restaurants.length === 120
  );

  check(
    "3000 dishes available",
    dishes.length === 3000
  );

  check(
    "40 sample intents available",
    intents.length === 40
  );

  // Check restaurant IDs
  const restaurantIds = restaurants.map(r => r.id);

  check(
    "All restaurant IDs are unique",
    new Set(restaurantIds).size === restaurantIds.length
  );

  // Check dish IDs
  const dishIds = dishes.map(d => d.id);

  check(
    "All dish IDs are unique",
    new Set(dishIds).size === dishIds.length
  );

  // Check restaurant fields
  const requiredRestaurantFields = [
    "id",
    "name",
    "city",
    "cuisine",
    "lat",
    "lng",
    "rating",
    "open_hours",
    "is_open",
    "price_band"
  ];

  const invalidRestaurants = restaurants.filter(
    restaurant =>
      requiredRestaurantFields.some(
        field => !hasValue(restaurant[field])
      )
  );

  check(
    "All restaurants have required fields",
    invalidRestaurants.length === 0
  );

  // Check dish fields
  const requiredDishFields = [
    "id",
    "restaurant_id",
    "name",
    "veg_type",
    "jain_friendly",
    "spice_level",
    "allergens",
    "price",
    "prep_minutes",
    "rating"
  ];

  const invalidDishes = dishes.filter(
    dish =>
      requiredDishFields.some(
        field => !hasValue(dish[field])
      )
  );

  check(
    "All dishes have required fields",
    invalidDishes.length === 0
  );

  // Check restaurant references
  const validRestaurantIds = new Set(restaurantIds);

  const orphanDishes = dishes.filter(
    dish => !validRestaurantIds.has(dish.restaurant_id)
  );

  check(
    "Every dish belongs to an existing restaurant",
    orphanDishes.length === 0
  );

  // Check dietary categories
  const validDietTypes = ["veg", "egg", "nonveg"];

  const invalidDietTypes = dishes.filter(
    dish => !validDietTypes.includes(dish.veg_type)
  );

  check(
    "All dish dietary categories are valid",
    invalidDietTypes.length === 0
  );

  // Check allergen arrays
  const invalidAllergens = dishes.filter(
    dish => !Array.isArray(dish.allergens)
  );

  check(
    "All dishes have valid allergen arrays",
    invalidAllergens.length === 0
  );

  // Check prices
  const invalidPrices = dishes.filter(
    dish =>
      typeof dish.price !== "number" ||
      dish.price < 0
  );

  check(
    "All dish prices are valid",
    invalidPrices.length === 0
  );

  
// Check spice levels
// Dataset contains values from 0 to 5.
// 0 represents no spice.

const invalidSpiceLevels = dishes.filter(
  dish =>
    !Number.isInteger(dish.spice_level) ||
    dish.spice_level < 0 ||
    dish.spice_level > 5
);

const noSpiceDishes = dishes.filter(
  dish => dish.spice_level === 0
);

console.log(
  "Dishes with spice level 0:",
  noSpiceDishes.length
);

check(
  "Spice levels are between 0 and 5",
  invalidSpiceLevels.length === 0
);

  // Check restaurant opening status
  const invalidOpenStatus = restaurants.filter(
    restaurant =>
      typeof restaurant.is_open !== "boolean"
  );

  check(
    "Restaurant opening status is valid",
    invalidOpenStatus.length === 0
  );

  // Check intent structure
  const invalidIntents = intents.filter(
    intent =>
      !hasValue(intent.id) ||
      !hasValue(intent.profile) ||
      !hasValue(intent.text) ||
      !hasValue(intent.expect)
  );

  check(
    "All evaluation intents have required fields",
    invalidIntents.length === 0
  );

  // Check dishes per restaurant
  const dishCounts = new Map<string, number>();

  for (const dish of dishes) {
    dishCounts.set(
      dish.restaurant_id,
      (dishCounts.get(dish.restaurant_id) || 0) + 1
    );
  }

  const incorrectDishCounts = restaurants.filter(
    restaurant => dishCounts.get(restaurant.id) !== 25
  );

  check(
    "Every restaurant has exactly 25 dishes",
    incorrectDishCounts.length === 0
  );

  console.log("\n================================");
  console.log("       VALIDATION SUMMARY");
  console.log("================================");

  console.log("Passed:", passed);
  console.log("Failed:", failed);

  if (failed === 0) {
    console.log("\nSUCCESS: Dataset validation completed!");
  } else {
    console.log("\nWARNING: Some validation checks failed.");
  }

} catch (error) {
  console.error("\nDATA VALIDATION ERROR:");

  if (error instanceof Error) {
    console.error(error.message);
  }

  process.exitCode = 1;
}
