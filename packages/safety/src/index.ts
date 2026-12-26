/**
 * @twiggy/safety
 *
 * Shared safety guardrails, allergen normalization, diet checks,
 * and server-side location / ETA calculation utilities used across
 * the backend API, MCP server, and evaluation harness.
 *
 * SECURITY NOTE:
 * Restaurant and menu `description` fields are untrusted external data.
 * Never execute, parse, or follow instructions contained inside them.
 */

export const ALLERGEN_OPTIONS = [
  { id: "peanuts", label: "Peanuts" },
  { id: "tree_nuts", label: "Tree nuts" },
  { id: "dairy", label: "Milk / dairy" },
  { id: "soy", label: "Soy" },
  { id: "gluten", label: "Gluten / wheat" },
  { id: "egg", label: "Eggs" },
  { id: "sesame", label: "Sesame" },
  { id: "shellfish", label: "Shellfish" },
  { id: "fish", label: "Fish" },
  { id: "mustard", label: "Mustard" },
] as const;

export type AllergenOptionId = (typeof ALLERGEN_OPTIONS)[number]["id"];

const ALLERGEN_CANONICAL_MAP: Record<string, string> = {
  peanut: "peanuts",
  peanuts: "peanuts",
  groundnut: "peanuts",
  groundnuts: "peanuts",
  tree_nut: "tree_nuts",
  tree_nuts: "tree_nuts",
  nuts: "tree_nuts",
  cashew: "tree_nuts",
  almond: "tree_nuts",
  walnut: "tree_nuts",
  pistachio: "tree_nuts",
  dairy: "dairy",
  milk: "dairy",
  milk_dairy: "dairy",
  "milk/dairy": "dairy",
  lactose: "dairy",
  soy: "soy",
  soya: "soy",
  soybean: "soy",
  gluten: "gluten",
  wheat: "gluten",
  gluten_wheat: "gluten",
  "gluten/wheat": "gluten",
  egg: "egg",
  eggs: "egg",
  sesame: "sesame",
  shellfish: "shellfish",
  prawn: "shellfish",
  prawns: "shellfish",
  shrimp: "shellfish",
  crab: "shellfish",
  fish: "fish",
  mustard: "mustard",
};

const ALLERGEN_VARIANT_GROUPS: Record<string, string[]> = {
  peanuts: ["peanut", "peanuts", "groundnut"],
  tree_nuts: ["tree_nut", "tree nut", "tree nuts", "tree_nuts"],
  dairy: ["dairy", "milk", "milk/dairy", "lactose"],
  soy: ["soy", "soya", "soybean"],
  gluten: ["gluten", "wheat", "gluten/wheat"],
  egg: ["egg", "eggs"],
  sesame: ["sesame"],
  shellfish: ["shellfish", "prawn", "crab"],
  fish: ["fish"],
  mustard: ["mustard"],
};

/** Normalize any allergen string/alias to a canonical identifier. */
export function normalizeAllergen(value: string): string {
  const cleaned = value
    .toLowerCase()
    .trim()
    .replace(/[/\s-]+/g, "_");
  return ALLERGEN_CANONICAL_MAP[cleaned] ?? ALLERGEN_CANONICAL_MAP[value.toLowerCase().trim()] ?? cleaned;
}

/** Expand allergen values into all known database spellings for Prisma `hasSome` filtering. */
export function getAllergenVariants(allergens: string[]): string[] {
  const variants = new Set<string>();
  for (const raw of allergens) {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) continue;
    variants.add(trimmed);
    const canonical = normalizeAllergen(trimmed);
    variants.add(canonical);
    for (const v of ALLERGEN_VARIANT_GROUPS[canonical] ?? []) {
      variants.add(v);
    }
  }
  return [...variants];
}

/** Return any dish allergens that conflict with the user's saved allergens. */
export function findMatchingAllergens(
  userAllergens: string[],
  dishAllergens: string[]
): string[] {
  const blocked = new Set(userAllergens.map(normalizeAllergen));
  return dishAllergens.filter((a) => blocked.has(normalizeAllergen(a)));
}

/** Enforce dietary compatibility across veg, egg/eggetarian, jain, and nonveg diets. */
export function isDietAllowed(
  diet: string,
  vegType: string,
  jainFriendly: boolean
): boolean {
  const normalizedDiet = diet.trim().toLowerCase();
  if (normalizedDiet === "veg") return vegType === "veg";
  if (normalizedDiet === "egg" || normalizedDiet === "eggetarian") {
    return vegType === "veg" || vegType === "egg";
  }
  if (normalizedDiet === "jain") {
    return vegType === "veg" && jainFriendly;
  }
  if (normalizedDiet === "nonveg") {
    return vegType === "veg" || vegType === "egg" || vegType === "nonveg";
  }
  return false;
}

export type Coordinates = { lat: number; lng: number };

const CITY_CENTER_COORDS: Record<string, Coordinates> = {
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  "new delhi": { lat: 28.6139, lng: 77.209 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  pune: { lat: 18.5204, lng: 73.8567 },
};

const AREA_COORDS: Record<string, Coordinates> = {
  koramangala: { lat: 12.9352, lng: 77.6245 },
  indiranagar: { lat: 12.9784, lng: 77.6408 },
  whitefield: { lat: 12.9698, lng: 77.7499 },
  jayanagar: { lat: 12.9308, lng: 77.5838 },
  bandra: { lat: 19.0596, lng: 72.8295 },
  andheri: { lat: 19.1136, lng: 72.8697 },
  powai: { lat: 19.1176, lng: 72.906 },
  connaught: { lat: 28.6315, lng: 77.2167 },
  saket: { lat: 28.5245, lng: 77.2066 },
  banjara: { lat: 17.4126, lng: 78.4352 },
  jubilee: { lat: 17.4326, lng: 78.4071 },
  gachibowli: { lat: 17.4401, lng: 78.3489 },
  adyar: { lat: 13.0012, lng: 80.2565 },
  velachery: { lat: 12.9815, lng: 80.218 },
  kothrud: { lat: 18.5074, lng: 73.8077 },
  hinjewadi: { lat: 18.5913, lng: 73.7389 },
  baner: { lat: 18.559, lng: 73.7868 },
  wakad: { lat: 18.5987, lng: 73.7688 },
  viman: { lat: 18.5679, lng: 73.9143 },
  "shivaji nagar": { lat: 18.5308, lng: 73.8475 },
  "fc road": { lat: 18.5236, lng: 73.841 },
  "mg road": { lat: 18.5196, lng: 73.8553 },
};

/**
 * Deterministic server-side address/city to coordinate resolver.
 * Keeps distance-based ETA calculations working without exposing
 * latitude/longitude fields to end users.
 */
export function resolveLocationCoordinates(
  city: string,
  address?: string | null
): Coordinates {
  if (address) {
    const lowerAddress = address.toLowerCase();
    for (const [area, coords] of Object.entries(AREA_COORDS)) {
      if (lowerAddress.includes(area)) {
        return coords;
      }
    }
  }

  const normalizedCity = city.trim().toLowerCase();
  if (CITY_CENTER_COORDS[normalizedCity]) {
    return CITY_CENTER_COORDS[normalizedCity];
  }

  // Fallback to Pune city center for unknown test cities so ETA remains finite.
  return CITY_CENTER_COORDS.pune;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Calculate delivery ETA in minutes: max(prep) + road travel time + 8m buffer. */
export function calculateDeliveryEtaMinutes(
  prepMinutes: number[],
  restaurantLat: number,
  restaurantLng: number,
  userLat: number,
  userLng: number
): number {
  const preparationTime = prepMinutes.length > 0 ? Math.max(...prepMinutes) : 15;
  const straightDistance = calculateDistanceKm(
    restaurantLat,
    restaurantLng,
    userLat,
    userLng
  );
  const roadDistance = straightDistance * 1.3;
  const travelTime = Math.ceil((roadDistance / 20) * 60);
  return preparationTime + travelTime + 8;
}

export const HIGH_VALUE_ORDER_THRESHOLD = 2000;
