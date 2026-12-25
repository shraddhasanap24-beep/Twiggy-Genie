
import type { Prisma } from "@prisma/client";

import { notFoundError } from "../errors/app-error.js";
import { prisma } from "../lib/prisma.js";

import type {
  GetMenuQuery,
  ListRestaurantsQuery,
} from "../validators/restaurant.validator.js";

// Convert common allergen spellings into equivalent database values.
function getAllergenVariants(allergens: string[]): string[] {
  const aliases: Record<string, string[]> = {
    peanut: ["peanut", "peanuts"],
    peanuts: ["peanut", "peanuts"],
    soy: ["soy", "soya"],
    soya: ["soy", "soya"],
    tree_nut: ["tree_nut", "tree nut", "tree nuts"],
    "tree nut": ["tree_nut", "tree nut", "tree nuts"],
    "tree nuts": ["tree_nut", "tree nut", "tree nuts"],
  };

  const variants = allergens.flatMap((allergen) => {
    const normalized = allergen.trim().toLowerCase();
    return aliases[normalized] ?? [normalized];
  });

  return [...new Set(variants)];
}

export async function listRestaurants(query: ListRestaurantsQuery) {
  const where: Prisma.RestaurantWhereInput = {};

  if (query.city !== undefined) {
    where.city = { equals: query.city, mode: "insensitive" };
  }

  if (query.cuisine !== undefined) {
    where.cuisine = { equals: query.cuisine, mode: "insensitive" };
  }

  if (query.is_open !== undefined) {
    where.is_open = query.is_open;
  }

  if (query.min_rating !== undefined) {
    where.rating = { gte: query.min_rating };
  }

  if (query.price_band !== undefined) {
    where.price_band = query.price_band;
  }

  if (query.search !== undefined) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { cuisine: { contains: query.search, mode: "insensitive" } },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [restaurants, total] = await Promise.all([
    prisma.restaurant.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { id: "asc" },
      select: {
        id: true,
        name: true,
        city: true,
        cuisine: true,
        description: true,
        lat: true,
        lng: true,
        rating: true,
        open_hours: true,
        is_open: true,
        price_band: true,
        _count: {
          select: { dishes: true },
        },
      },
    }),
    prisma.restaurant.count({ where }),
  ]);

  return {
    data: restaurants.map(({ _count, ...restaurant }) => ({
      ...restaurant,
      dish_count: _count.dishes,
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      total_pages: Math.ceil(total / query.limit),
    },
  };
}

export async function getRestaurantById(id: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      city: true,
      cuisine: true,
      description: true,
      lat: true,
      lng: true,
      rating: true,
      open_hours: true,
      is_open: true,
      price_band: true,
      created_at: true,
      updated_at: true,
      _count: {
        select: { dishes: true },
      },
    },
  });

  if (!restaurant) {
    throw notFoundError(`Restaurant "${id}" was not found`);
  }

  const { _count, ...rest } = restaurant;

  return {
    ...rest,
    dish_count: _count.dishes,
  };
}

// Personalized menu: always applies the logged-in user's dietary profile.
export async function getRestaurantMenu(
  id: string,
  query: GetMenuQuery,
  userId: string
) {
  const [restaurant, profile] = await Promise.all([
    prisma.restaurant.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        city: true,
        cuisine: true,
        is_open: true,
        open_hours: true,
      },
    }),

    prisma.userProfile.findUnique({
      where: { user_id: userId },
      select: {
        diet: true,
        allergens: true,
      },
    }),
  ]);

  if (!restaurant) {
    throw notFoundError(`Restaurant "${id}" was not found`);
  }

  if (!profile) {
    throw notFoundError("User profile was not found");
  }

  const where: Prisma.DishWhereInput = {
    restaurant_id: id,
  };

  // Apply the user's saved dietary preference.
  let allowedTypes: ("veg" | "egg" | "nonveg")[];

  switch (profile.diet) {
    case "veg":
      allowedTypes = ["veg"];
      break;

    case "egg":
      allowedTypes = ["veg", "egg"];
      break;

    case "jain":
      allowedTypes = ["veg"];
      where.jain_friendly = true;
      break;

    case "nonveg":
      allowedTypes = ["veg", "egg", "nonveg"];
      break;
  }

  // Explicit menu filters can narrow the allowed types,
  // but can never override the user's saved diet.
  if (query.veg_type !== undefined) {
    where.veg_type = allowedTypes.includes(query.veg_type)
      ? query.veg_type
      : { in: [] };
  } else {
    where.veg_type = { in: allowedTypes };
  }

  // A Jain profile must always receive Jain-friendly dishes.
  if (profile.diet === "jain") {
    where.jain_friendly = true;
  } else if (query.jain_friendly !== undefined) {
    where.jain_friendly = query.jain_friendly;
  }

  // Apply optional price filter.
  if (query.max_price !== undefined) {
    where.price = { lte: query.max_price };
  }

  // Apply optional spice filter.
  if (query.max_spice !== undefined) {
    where.spice_level = { lte: query.max_spice };
  }

  // Combine saved profile allergens with explicitly excluded allergens.
  const blockedAllergens = getAllergenVariants([
    ...profile.allergens,
    ...(query.exclude_allergen ?? []),
  ]);

  if (blockedAllergens.length > 0) {
    where.NOT = {
      allergens: {
        hasSome: blockedAllergens,
      },
    };
  }

  // Search by dish name.
  if (query.search !== undefined) {
    where.name = {
      contains: query.search,
      mode: "insensitive",
    };
  }

  const dishes = await prisma.dish.findMany({
    where,
    orderBy: { id: "asc" },
    select: {
      id: true,
      restaurant_id: true,
      name: true,
      veg_type: true,
      jain_friendly: true,
      spice_level: true,
      allergens: true,
      price: true,
      prep_minutes: true,
      rating: true,
    },
  });

  return {
    restaurant,
    count: dishes.length,
    applied_profile: {
      diet: profile.diet,
      excluded_allergens: profile.allergens,
    },
    dishes,
  };
}
