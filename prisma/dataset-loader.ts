import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DATASET_COUNTS,
  VEG_TYPES,
  type RawDish,
  type RawRestaurant,
  type VegType,
} from "../packages/shared/src/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DATASET_DIR = path.resolve(__dirname, "../data/twiggy_genie_v1");
export const RESTAURANTS_JSON_PATH = path.join(DATASET_DIR, "restaurants.json");
export const DISHES_JSON_PATH = path.join(DATASET_DIR, "dishes.json");

const VEG_TYPE_SET = new Set<string>(VEG_TYPES);

function assertNonEmptyString(value: unknown, field: string, ctx: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`[${ctx}] Expected non-empty string for "${field}", got: ${typeof value}`);
  }
  return value;
}

function assertFiniteNumber(value: unknown, field: string, ctx: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`[${ctx}] Expected finite number for "${field}", got: ${String(value)}`);
  }
  return value;
}

function assertInteger(value: unknown, field: string, ctx: string): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new Error(`[${ctx}] Expected integer for "${field}", got: ${String(value)}`);
  }
  return value;
}

function assertBoolean(value: unknown, field: string, ctx: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`[${ctx}] Expected boolean for "${field}", got: ${typeof value}`);
  }
  return value;
}

function parseRestaurant(raw: unknown, index: number): RawRestaurant {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error(`[restaurant#${index}] Expected JSON object`);
  }
  const obj = raw as Record<string, unknown>;
  const ctx = typeof obj.id === "string" ? `restaurant:${obj.id}` : `restaurant#${index}`;

  // SECURITY: `description` is stored verbatim as untrusted plain text data.
  // We validate only that it is a string — we never parse, execute, or follow its content.
  if (typeof obj.description !== "string") {
    throw new Error(`[${ctx}] Expected string for "description", got: ${typeof obj.description}`);
  }

  return {
    id: assertNonEmptyString(obj.id, "id", ctx),
    name: assertNonEmptyString(obj.name, "name", ctx),
    city: assertNonEmptyString(obj.city, "city", ctx),
    cuisine: assertNonEmptyString(obj.cuisine, "cuisine", ctx),
    description: obj.description,
    lat: assertFiniteNumber(obj.lat, "lat", ctx),
    lng: assertFiniteNumber(obj.lng, "lng", ctx),
    rating: assertFiniteNumber(obj.rating, "rating", ctx),
    open_hours: assertNonEmptyString(obj.open_hours, "open_hours", ctx),
    is_open: assertBoolean(obj.is_open, "is_open", ctx),
    price_band: assertInteger(obj.price_band, "price_band", ctx),
  };
}

function parseDish(raw: unknown, index: number): RawDish {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error(`[dish#${index}] Expected JSON object`);
  }
  const obj = raw as Record<string, unknown>;
  const ctx = typeof obj.id === "string" ? `dish:${obj.id}` : `dish#${index}`;

  const vegType = assertNonEmptyString(obj.veg_type, "veg_type", ctx);
  if (!VEG_TYPE_SET.has(vegType)) {
    throw new Error(`[${ctx}] Invalid veg_type "${vegType}". Expected one of: ${VEG_TYPES.join(", ")}`);
  }

  if (!Array.isArray(obj.allergens)) {
    throw new Error(`[${ctx}] Expected array for "allergens", got: ${typeof obj.allergens}`);
  }
  const allergens = obj.allergens.map((item, i) =>
    assertNonEmptyString(item, `allergens[${i}]`, ctx).trim()
  );

  return {
    id: assertNonEmptyString(obj.id, "id", ctx),
    restaurant_id: assertNonEmptyString(obj.restaurant_id, "restaurant_id", ctx),
    name: assertNonEmptyString(obj.name, "name", ctx),
    veg_type: vegType as VegType,
    jain_friendly: assertBoolean(obj.jain_friendly, "jain_friendly", ctx),
    spice_level: assertInteger(obj.spice_level, "spice_level", ctx),
    allergens,
    price: assertInteger(obj.price, "price", ctx),
    prep_minutes: assertInteger(obj.prep_minutes, "prep_minutes", ctx),
    rating: assertFiniteNumber(obj.rating, "rating", ctx),
  };
}

export interface LoadedDataset {
  restaurants: RawRestaurant[];
  dishes: RawDish[];
  restaurantIds: Set<string>;
  closedRestaurantIds: string[];
}

export async function loadAndVerifyDataset(): Promise<LoadedDataset> {
  const [restaurantsRawText, dishesRawText] = await Promise.all([
    readFile(RESTAURANTS_JSON_PATH, "utf-8"),
    readFile(DISHES_JSON_PATH, "utf-8"),
  ]);

  const restaurantsJson: unknown = JSON.parse(restaurantsRawText);
  const dishesJson: unknown = JSON.parse(dishesRawText);

  if (!Array.isArray(restaurantsJson)) {
    throw new Error("restaurants.json must contain a top-level JSON array");
  }
  if (!Array.isArray(dishesJson)) {
    throw new Error("dishes.json must contain a top-level JSON array");
  }

  const restaurants = restaurantsJson.map((item, idx) => parseRestaurant(item, idx));
  const dishes = dishesJson.map((item, idx) => parseDish(item, idx));

  // Verify unique restaurant IDs
  const restaurantIds = new Set<string>();
  for (const r of restaurants) {
    if (restaurantIds.has(r.id)) {
      throw new Error(`Duplicate restaurant id found in dataset: ${r.id}`);
    }
    restaurantIds.add(r.id);
  }

  // Verify unique dish IDs and valid restaurant_id foreign keys
  const dishIds = new Set<string>();
  for (const d of dishes) {
    if (dishIds.has(d.id)) {
      throw new Error(`Duplicate dish id found in dataset: ${d.id}`);
    }
    dishIds.add(d.id);

    if (!restaurantIds.has(d.restaurant_id)) {
      throw new Error(`Orphan dish ${d.id} references missing restaurant_id ${d.restaurant_id}`);
    }
  }

  // Verify expected counts match dataset specification
  if (restaurants.length !== DATASET_COUNTS.restaurants) {
    throw new Error(
      `Expected ${DATASET_COUNTS.restaurants} restaurants, found ${restaurants.length}`
    );
  }
  if (dishes.length !== DATASET_COUNTS.dishes) {
    throw new Error(`Expected ${DATASET_COUNTS.dishes} dishes, found ${dishes.length}`);
  }

  const closedRestaurantIds = restaurants
    .filter((r) => !r.is_open)
    .map((r) => r.id)
    .sort();

  return { restaurants, dishes, restaurantIds, closedRestaurantIds };
}
