import { VEG_TYPES } from "@twiggy/shared";
import { z } from "zod";

const booleanQuerySchema = z.enum(["true", "false"]).transform((value) => value === "true");

export const restaurantIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, "Restaurant id is required")
    .max(32, "Restaurant id is too long")
    .regex(/^[A-Za-z0-9_-]+$/, "Restaurant id may only contain letters, numbers, '-' or '_'"),
});

export const listRestaurantsQuerySchema = z.object({
  city: z.string().trim().min(1).max(64).optional(),
  cuisine: z.string().trim().min(1).max(64).optional(),
  is_open: booleanQuerySchema.optional(),
  veg_type: z.enum(VEG_TYPES).optional(),
  jain_friendly: booleanQuerySchema.optional(),
  max_price: z.coerce.number().int().positive().max(100000).optional(),
  max_eta: z.coerce.number().int().positive().max(240).optional(),
  min_rating: z.coerce.number().min(0).max(5).optional(),
  price_band: z.coerce.number().int().min(1).max(4).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(120).default(20),
});

export const getMenuQuerySchema = z.object({
  veg_type: z.enum(VEG_TYPES).optional(),
  jain_friendly: booleanQuerySchema.optional(),
  min_price: z.coerce.number().int().min(0).max(100000).optional(),
  max_price: z.coerce.number().int().positive().max(100000).optional(),
  max_spice: z.coerce.number().int().min(0).max(5).optional(),
  exclude_allergen: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .transform((raw) =>
      raw
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item.length > 0)
    )
    .optional(),
  search: z.string().trim().min(1).max(100).optional(),
});

export type RestaurantIdParam = z.infer<typeof restaurantIdParamSchema>;
export type ListRestaurantsQuery = z.infer<typeof listRestaurantsQuerySchema>;
export type GetMenuQuery = z.infer<typeof getMenuQuerySchema>;
