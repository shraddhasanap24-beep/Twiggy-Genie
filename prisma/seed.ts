/**
 * Idempotent seed script for Twiggy Genie (Phase 1).
 *
 * Imports 120 restaurants and 3,000 dishes from:
 *   - data/twiggy_genie_v1/restaurants.json
 *   - data/twiggy_genie_v1/dishes.json
 *
 * Preserves all original IDs (R001..R120, D0001..D3000).
 * Stores `allergens` as a PostgreSQL TEXT[] array.
 * Treats `description` strictly as untrusted plain text data.
 *
 * Usage:
 *   npm run db:seed            # Seed PostgreSQL database
 *   npx tsx prisma/seed.ts --dry-run  # Parse and validate JSON only (no DB write)
 */

import { PrismaClient } from "@prisma/client";
import { loadAndVerifyDataset } from "./dataset-loader.js";
import { loadRootEnv } from "./env.js";

loadRootEnv();

const BATCH_SIZE = 50;

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  console.log("[seed] Loading and verifying dataset JSON files...");

  const { restaurants, dishes, closedRestaurantIds } = await loadAndVerifyDataset();

  const dishesWithAllergens = dishes.filter((d) => d.allergens.length > 0).length;
  const jainFriendlyDishes = dishes.filter((d) => d.jain_friendly).length;

  console.log(
    `[seed] Dataset loaded: ${restaurants.length} restaurants (${closedRestaurantIds.length} closed), ` +
      `${dishes.length} dishes (${jainFriendlyDishes} jain-friendly, ${dishesWithAllergens} with allergens).`
  );

  if (dryRun) {
    console.log("[seed] Dry run complete. No database writes were performed.");
    return;
  }

  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and configure your PostgreSQL connection string."
    );
  }

  const prisma = new PrismaClient();

  try {
    console.log("[seed] Connecting to PostgreSQL...");
    await prisma.$connect();

    await prisma.$transaction(
      async (tx) => {
        console.log(`[seed] Upserting ${restaurants.length} restaurants in batches of ${BATCH_SIZE}...`);
        for (const batch of chunk(restaurants, BATCH_SIZE)) {
          await Promise.all(
            batch.map((r) =>
              tx.restaurant.upsert({
                where: { id: r.id },
                update: {
                  name: r.name,
                  city: r.city,
                  cuisine: r.cuisine,
                  // SECURITY: Stored verbatim as untrusted data; never interpreted.
                  description: r.description,
                  lat: r.lat,
                  lng: r.lng,
                  rating: r.rating,
                  open_hours: r.open_hours,
                  is_open: r.is_open,
                  price_band: r.price_band,
                },
                create: {
                  id: r.id,
                  name: r.name,
                  city: r.city,
                  cuisine: r.cuisine,
                  description: r.description,
                  lat: r.lat,
                  lng: r.lng,
                  rating: r.rating,
                  open_hours: r.open_hours,
                  is_open: r.is_open,
                  price_band: r.price_band,
                },
              })
            )
          );
        }

        console.log(`[seed] Upserting ${dishes.length} dishes in batches of ${BATCH_SIZE}...`);
        for (const batch of chunk(dishes, BATCH_SIZE)) {
          await Promise.all(
            batch.map((d) =>
              tx.dish.upsert({
                where: { id: d.id },
                update: {
                  restaurant_id: d.restaurant_id,
                  name: d.name,
                  veg_type: d.veg_type,
                  jain_friendly: d.jain_friendly,
                  spice_level: d.spice_level,
                  allergens: d.allergens,
                  price: d.price,
                  prep_minutes: d.prep_minutes,
                  rating: d.rating,
                },
                create: {
                  id: d.id,
                  restaurant_id: d.restaurant_id,
                  name: d.name,
                  veg_type: d.veg_type,
                  jain_friendly: d.jain_friendly,
                  spice_level: d.spice_level,
                  allergens: d.allergens,
                  price: d.price,
                  prep_minutes: d.prep_minutes,
                  rating: d.rating,
                },
              })
            )
          );
        }
      },
      {
        maxWait: 10_000,
        timeout: 120_000,
      }
    );

    const [restaurantCount, dishCount] = await Promise.all([
      prisma.restaurant.count(),
      prisma.dish.count(),
    ]);

    console.log(
      `[seed] SUCCESS: Database now holds ${restaurantCount} restaurants and ${dishCount} dishes.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[seed] FAILED: ${message}`);
  process.exit(1);
});
