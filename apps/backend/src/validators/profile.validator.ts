
import { z } from "zod";

export const updateProfileSchema = z.object({
  diet: z.enum(["veg", "egg", "nonveg", "jain"]).optional(),

  allergens: z.array(z.string().trim().min(1)).optional(),

  city: z.string().trim().min(2).max(100).optional(),

  budget: z.number().int().positive().optional(),

  address: z.string().trim().min(5).max(250).optional(),

  lat: z.number().min(-90).max(90).optional(),

  lng: z.number().min(-180).max(180).optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field is required" }
);

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
