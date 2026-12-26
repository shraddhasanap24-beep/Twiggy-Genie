import type { Prisma } from "@prisma/client";
import {
  calculateDeliveryEtaMinutes,
  getAllergenVariants,
  resolveLocationCoordinates,
} from "@twiggy/safety";

import { notFoundError } from "../errors/app-error.js";
import { prisma } from "../lib/prisma.js";

import type {
  GetMenuQuery,
  ListRestaurantsQuery,
} from "../validators/restaurant.validator.js";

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

  // Dish-level filters: return restaurants serving at least one matching dish.
  const dishSome: Prisma.DishWhereInput = {};
  if (query.veg_type !== undefined) {
    dishSome.veg_type = query.veg_type;
  }
  if (query.jain_friendly !== undefined) {
    dishSome.jain_friendly = query.jain_friendly;
  }
  if (query.max_price !== undefined) {
    dishSome.price = { lte: query.max_price };
  }
  if (Object.keys(dishSome).length > 0) {
    where.dishes = { some: dishSome };
  }

  if (query.search !== undefined) {
    // Search structured name, cuisine, city, and dish names; never evaluate `description`.
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { cuisine: { contains: query.search, mode: "insensitive" } },
      { city: { contains: query.search, mode: "insensitive" } },
      { dishes: { some: { name: { contains: query.search, mode: "insensitive" } } } },
    ];
  }

  const allMatching = await prisma.restaurant.findMany({
    where,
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
      dishes: query.search
        ? {
            where: {
              name: { contains: query.search, mode: "insensitive" },
            },
            select: {
              id: true,
              name: true,
              price: true,
              veg_type: true,
              jain_friendly: true,
              spice_level: true,
              prep_minutes: true,
              rating: true,
            },
            orderBy: { rating: "desc" },
            take: 5,
          }
        : {
            select: {
              prep_minutes: true,
              price: true,
            },
            orderBy: { prep_minutes: "asc" },
            take: 1,
          },
    },
  });

  // Compute server-side estimated ETA from city center coordinates when needed.
  const withEta = allMatching.map(({ _count, dishes, ...restaurant }) => {
    const userCoords = resolveLocationCoordinates(query.city ?? restaurant.city);
    const fastestPrep =
      dishes.length > 0
        ? Math.min(...dishes.map((d) => d.prep_minutes))
        : 15;
    const estimated_eta_minutes = calculateDeliveryEtaMinutes(
      [fastestPrep],
      restaurant.lat,
      restaurant.lng,
      userCoords.lat,
      userCoords.lng
    );
    return {
      ...restaurant,
      dish_count: _count.dishes,
      estimated_eta_minutes,
      ...(query.search
        ? {
            matching_dishes: dishes,
          }
        : {}),
    };
  });

  const filtered =
    query.max_eta !== undefined
      ? withEta.filter((r) => r.estimated_eta_minutes <= query.max_eta!)
      : withEta;

  const total = filtered.length;
  const skip = (query.page - 1) * query.limit;
  const pageData = filtered.slice(skip, skip + query.limit);

  return {
    data: pageData,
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

  // Apply optional price range filters.
  if (query.min_price !== undefined || query.max_price !== undefined) {
    where.price = {
      ...(query.min_price !== undefined ? { gte: query.min_price } : {}),
      ...(query.max_price !== undefined ? { lte: query.max_price } : {}),
    };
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
