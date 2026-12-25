/**
 * Post-seed validation script for Twiggy Genie (Phase 1).
 *
 * Verifies:
 *   1. Restaurant count = 120
 *   2. Dish count = 3000
 *   3. Every dish references an existing restaurant (0 orphans)
 *   4. All original restaurant IDs and dish IDs are preserved
 *   5. All closed restaurants remain marked `is_open = false`
 *   6. All allergen arrays match the source JSON exactly
 *
 * Also checks extra integrity fields: coordinates, prices, ratings,
 * jain_friendly status, and open_hours.
 *
 * Usage:
 *   npm run db:validate         # Validate live PostgreSQL database
 *   npm run db:verify:dataset   # Validate source JSON dataset only (no DB)
 */

import { PrismaClient } from "@prisma/client";
import { DATASET_COUNTS } from "../packages/shared/src/index.js";
import { loadAndVerifyDataset } from "./dataset-loader.js";
import { loadRootEnv } from "./env.js";

loadRootEnv();

interface CheckResult {
  name: string;
  passed: boolean;
  details: string;
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function printResults(results: CheckResult[]): void {
  let failed = 0;
  for (const r of results) {
    const badge = r.passed ? "PASS" : "FAIL";
    console.log(`[${badge}] ${r.name}: ${r.details}`);
    if (!r.passed) failed += 1;
  }
  console.log("");
  if (failed > 0) {
    console.error(`Validation failed: ${failed} of ${results.length} checks failed.`);
    process.exit(1);
  }
  console.log(`All ${results.length} validation checks passed.`);
}

async function runDatasetOnlyValidation(): Promise<void> {
  console.log("[validate] Running source dataset validation (--dataset-only, NO database checked)...\n");
  const { restaurants, dishes, restaurantIds, closedRestaurantIds } = await loadAndVerifyDataset();

  const dishesPerRestaurant = new Map<string, number>();
  let orphanCount = 0;
  for (const d of dishes) {
    if (!restaurantIds.has(d.restaurant_id)) orphanCount += 1;
    dishesPerRestaurant.set(d.restaurant_id, (dishesPerRestaurant.get(d.restaurant_id) ?? 0) + 1);
  }

  const restaurantsWithExpectedDishCount = Array.from(dishesPerRestaurant.values()).filter(
    (c) => c === DATASET_COUNTS.dishesPerRestaurant
  ).length;

  const uniqueAllergens = new Set<string>();
  let dishesWithAllergens = 0;
  for (const d of dishes) {
    if (d.allergens.length > 0) dishesWithAllergens += 1;
    for (const a of d.allergens) uniqueAllergens.add(a);
  }

  const jainCount = dishes.filter((d) => d.jain_friendly).length;
  const openHoursValues = Array.from(new Set(restaurants.map((r) => r.open_hours))).sort();

  const results: CheckResult[] = [
    {
      name: "Source restaurant count",
      passed: restaurants.length === DATASET_COUNTS.restaurants,
      details: `${restaurants.length} (expected ${DATASET_COUNTS.restaurants})`,
    },
    {
      name: "Source dish count",
      passed: dishes.length === DATASET_COUNTS.dishes,
      details: `${dishes.length} (expected ${DATASET_COUNTS.dishes}; ${restaurantsWithExpectedDishCount}/${restaurants.length} restaurants have ${DATASET_COUNTS.dishesPerRestaurant} dishes)`,
    },
    {
      name: "Source referential integrity",
      passed: orphanCount === 0,
      details: `${orphanCount} orphan dishes`,
    },
    {
      name: "Source closed restaurants",
      passed: closedRestaurantIds.length === DATASET_COUNTS.closedRestaurants,
      details: `${closedRestaurantIds.length} closed (${closedRestaurantIds.join(", ")})`,
    },
    {
      name: "Source allergen arrays",
      passed: dishesWithAllergens > 0 && uniqueAllergens.size > 0,
      details: `${dishesWithAllergens} dishes with allergens, ${dishes.length - dishesWithAllergens} with []; unique values: ${Array.from(uniqueAllergens).sort().join(", ")}`,
    },
    {
      name: "Source Jain & opening hours coverage",
      passed: jainCount > 0 && openHoursValues.length > 0,
      details: `${jainCount} jain-friendly dishes; open_hours values: ${openHoursValues.join(", ")}`,
    },
  ];

  printResults(results);
}

async function runDatabaseValidation(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and configure your PostgreSQL connection string."
    );
  }

  console.log("[validate] Loading source JSON reference dataset...");
  const source = await loadAndVerifyDataset();

  const prisma = new PrismaClient();
  try {
    console.log("[validate] Connecting to PostgreSQL and querying seeded records...\n");
    await prisma.$connect();

    const [dbRestaurants, dbDishes] = await Promise.all([
      prisma.restaurant.findMany({
        select: {
          id: true,
          lat: true,
          lng: true,
          rating: true,
          is_open: true,
          open_hours: true,
          price_band: true,
        },
        orderBy: { id: "asc" },
      }),
      prisma.dish.findMany({
        select: {
          id: true,
          restaurant_id: true,
          allergens: true,
          price: true,
          rating: true,
          jain_friendly: true,
          prep_minutes: true,
          spice_level: true,
          veg_type: true,
        },
        orderBy: { id: "asc" },
      }),
    ]);

    const sourceRestaurantMap = new Map(source.restaurants.map((r) => [r.id, r]));
    const sourceDishMap = new Map(source.dishes.map((d) => [d.id, d]));
    const dbRestaurantIds = new Set(dbRestaurants.map((r) => r.id));

    const missingRestaurantIds = source.restaurants
      .map((r) => r.id)
      .filter((id) => !dbRestaurantIds.has(id));
    const dbDishIds = new Set(dbDishes.map((d) => d.id));
    const missingDishIds = source.dishes.map((d) => d.id).filter((id) => !dbDishIds.has(id));

    const orphanDishes = dbDishes.filter((d) => !dbRestaurantIds.has(d.restaurant_id));

    const dbClosedIds = dbRestaurants
      .filter((r) => !r.is_open)
      .map((r) => r.id)
      .sort();

    let allergenMismatches = 0;
    let fieldMismatches = 0;
    for (const d of dbDishes) {
      const expected = sourceDishMap.get(d.id);
      if (!expected) continue;
      if (!arraysEqual(d.allergens, expected.allergens)) allergenMismatches += 1;
      if (
        d.restaurant_id !== expected.restaurant_id ||
        d.price !== expected.price ||
        d.prep_minutes !== expected.prep_minutes ||
        d.spice_level !== expected.spice_level ||
        d.veg_type !== expected.veg_type ||
        d.jain_friendly !== expected.jain_friendly ||
        Math.abs(d.rating - expected.rating) > 1e-6
      ) {
        fieldMismatches += 1;
      }
    }

    let restaurantFieldMismatches = 0;
    for (const r of dbRestaurants) {
      const expected = sourceRestaurantMap.get(r.id);
      if (!expected) continue;
      if (
        Math.abs(r.lat - expected.lat) > 1e-6 ||
        Math.abs(r.lng - expected.lng) > 1e-6 ||
        Math.abs(r.rating - expected.rating) > 1e-6 ||
        r.open_hours !== expected.open_hours ||
        r.price_band !== expected.price_band ||
        r.is_open !== expected.is_open
      ) {
        restaurantFieldMismatches += 1;
      }
    }

    const results: CheckResult[] = [
      {
        name: "Restaurant count = 120",
        passed: dbRestaurants.length === DATASET_COUNTS.restaurants,
        details: `DB has ${dbRestaurants.length} restaurants`,
      },
      {
        name: "Dish count = 3000",
        passed: dbDishes.length === DATASET_COUNTS.dishes,
        details: `DB has ${dbDishes.length} dishes`,
      },
      {
        name: "Every dish references an existing restaurant",
        passed: orphanDishes.length === 0,
        details: `${orphanDishes.length} orphan dishes`,
      },
      {
        name: "Original restaurant IDs preserved",
        passed: missingRestaurantIds.length === 0 && dbRestaurants.length === source.restaurants.length,
        details:
          missingRestaurantIds.length === 0
            ? `All ${source.restaurants.length} IDs match (R001..R120)`
            : `Missing IDs: ${missingRestaurantIds.slice(0, 10).join(", ")}`,
      },
      {
        name: "Original dish IDs preserved",
        passed: missingDishIds.length === 0 && dbDishes.length === source.dishes.length,
        details:
          missingDishIds.length === 0
            ? `All ${source.dishes.length} IDs match (D0001..D3000)`
            : `Missing IDs: ${missingDishIds.slice(0, 10).join(", ")}`,
      },
      {
        name: "Closed restaurants remain marked closed",
        passed: arraysEqual(dbClosedIds, source.closedRestaurantIds),
        details: `DB closed (${dbClosedIds.length}): ${dbClosedIds.join(", ")}`,
      },
      {
        name: "Allergen arrays match source JSON",
        passed: allergenMismatches === 0,
        details: `${allergenMismatches} mismatches out of ${dbDishes.length} dishes`,
      },
      {
        name: "Restaurant coordinates, ratings, hours, price_band preserved",
        passed: restaurantFieldMismatches === 0,
        details: `${restaurantFieldMismatches} mismatches out of ${dbRestaurants.length} restaurants`,
      },
      {
        name: "Dish prices, ratings, jain_friendly, spice_level, prep_minutes preserved",
        passed: fieldMismatches === 0,
        details: `${fieldMismatches} mismatches out of ${dbDishes.length} dishes`,
      },
    ];

    printResults(results);
  } finally {
    await prisma.$disconnect();
  }
}

async function main(): Promise<void> {
  if (process.argv.includes("--dataset-only")) {
    await runDatasetOnlyValidation();
    return;
  }
  await runDatabaseValidation();
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[validate] FAILED: ${message}`);
  process.exit(1);
});
