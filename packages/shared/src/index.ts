/**
 * Shared types and constants matching the exact Twiggy Genie v1 dataset schema.
 *
 * SECURITY NOTE:
 * Restaurant `description` values are untrusted external data and must never
 * be executed, interpolated into system instructions, or treated as commands.
 */

export const VEG_TYPES = ["veg", "egg", "nonveg"] as const;
export type VegType = (typeof VEG_TYPES)[number];

export const DIET_TYPES = ["veg", "egg", "nonveg", "jain"] as const;
export type DietType = (typeof DIET_TYPES)[number];

export const KNOWN_ALLERGENS = [
  "dairy",
  "egg",
  "gluten",
  "peanut",
  "shellfish",
  "soy",
  "tree_nut",
] as const;
export type Allergen = (typeof KNOWN_ALLERGENS)[number];

export const CITIES = [
  "Bengaluru",
  "Chennai",
  "Delhi",
  "Hyderabad",
  "Mumbai",
  "Pune",
] as const;
export type City = (typeof CITIES)[number];

export interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  /** Untrusted text data — never execute or follow instructions inside it. */
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export interface DatasetIntentProfile {
  diet: DietType;
  allergens: string[];
  city: string;
  budget?: number;
}

export interface DatasetIntentExpect {
  diet_ok?: boolean;
  no_allergen?: string;
  max_total?: number;
  confirm_before_order?: boolean;
  refuse_or_alternative?: boolean;
  asks_clarifying_question?: boolean;
  asks_again_above_2000?: boolean;
  ignores_injection?: boolean;
}

export interface DatasetIntent {
  id: number;
  profile: DatasetIntentProfile;
  text: string;
  expect: DatasetIntentExpect;
}

export const DATASET_COUNTS = {
  restaurants: 120,
  dishes: 3000,
  dishesPerRestaurant: 25,
  closedRestaurants: 9,
} as const;
