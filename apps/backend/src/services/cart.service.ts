
import { prisma } from "../lib/prisma.js";
import { AppError } from "../errors/app-error.js";

import type {
  AddCartItemInput,
  UpdateCartItemInput,
} from "../validators/cart.validator.js";

// Normalize common allergen names to prevent alias-based bypasses.
function normalizeAllergen(value: string): string {
  const normalized = value.toLowerCase().trim().replace(/[\s-]+/g, "_");

  const aliases: Record<string, string> = {
    peanut: "peanuts",
    peanuts: "peanuts",
    soy: "soy",
    soya: "soy",
    tree_nut: "tree_nuts",
    tree_nuts: "tree_nuts",
  };

  return aliases[normalized] ?? normalized;
}

// Check whether a dish satisfies the user's dietary preference.
function isDietAllowed(
  diet: string,
  vegType: string,
  jainFriendly: boolean
): boolean {
  if (diet === "veg") return vegType === "veg";

  if (diet === "egg") {
    return vegType === "veg" || vegType === "egg";
  }

  if (diet === "jain") {
    return vegType === "veg" && jainFriendly;
  }

  if (diet === "nonveg") {
    return ["veg", "egg", "nonveg"].includes(vegType);
  }

  return false;
}

// Calculate and return the user's current cart.
export async function getCart(userId: string) {
  const cart = await prisma.cart.findFirst({
    where: {
      user_id: userId,
      status: "ACTIVE",
    },
    include: {
      restaurant: {
        select: {
          id: true,
          name: true,
          city: true,
          is_open: true,
        },
      },
      items: {
        include: {
          dish: {
            select: {
              id: true,
              name: true,
              veg_type: true,
              jain_friendly: true,
              allergens: true,
              price: true,
              prep_minutes: true,
              rating: true,
            },
          },
        },
        orderBy: {
          created_at: "asc",
        },
      },
    },
  });

  if (!cart) {
    return {
      id: null,
      status: "EMPTY",
      restaurant: null,
      items: [],
      item_count: 0,
      total_amount: 0,
    };
  }

  const itemCount = cart.items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const totalAmount = cart.items.reduce(
    (total, item) => total + item.unit_price * item.quantity,
    0
  );

  return {
    id: cart.id,
    status: cart.status,
    restaurant: cart.restaurant,
    items: cart.items.map((item) => ({
      id: item.id,
      dish_id: item.dish_id,
      name: item.dish.name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      subtotal: item.unit_price * item.quantity,
      dish: item.dish,
    })),
    item_count: itemCount,
    total_amount: totalAmount,
  };
}

// Add a dish after checking all safety rules.
export async function addCartItem(
  userId: string,
  input: AddCartItemInput
) {
  await prisma.$transaction(async (tx) => {
    // 1. Get the user's profile.
    const profile = await tx.userProfile.findUnique({
      where: { user_id: userId },
    });

    if (!profile) {
      throw new AppError(404, "PROFILE_NOT_FOUND", "User profile not found");
    }

    // 2. Find the dish and its restaurant.
    const dish = await tx.dish.findUnique({
      where: { id: input.dish_id },
      include: {
        restaurant: true,
      },
    });

    if (!dish) {
      throw new AppError(404, "DISH_NOT_FOUND", "Dish not found");
    }

    // 3. Check restaurant availability.
    if (!dish.restaurant.is_open) {
      throw new AppError(
        400,
        "RESTAURANT_CLOSED",
        "This restaurant is currently closed"
      );
    }

    // 4. Check dietary preference.
    if (!isDietAllowed(profile.diet, dish.veg_type, dish.jain_friendly)) {
      throw new AppError(
        403,
        "DIET_RESTRICTION",
        "This dish does not match your dietary preference"
      );
    }

    // 5. Check allergens.
    const userAllergens = new Set(
      profile.allergens.map(normalizeAllergen)
    );

    const matchingAllergens = dish.allergens.filter((allergen) =>
      userAllergens.has(normalizeAllergen(allergen))
    );

    if (matchingAllergens.length > 0) {
      throw new AppError(
        403,
        "ALLERGEN_RESTRICTION",
        "This dish contains an allergen in your profile",
        { allergens: matchingAllergens }
      );
    }

    // 6. Find the user's active cart.
    let cart = await tx.cart.findFirst({
      where: {
        user_id: userId,
        status: "ACTIVE",
      },
      include: {
        items: true,
      },
    });

    // 7. Allow only one restaurant per cart.
    if (cart?.restaurant_id && cart.restaurant_id !== dish.restaurant_id) {
      throw new AppError(
        409,
        "DIFFERENT_RESTAURANT",
        "Your cart already contains dishes from another restaurant. Clear it before adding dishes from this restaurant."
      );
    }

    // 8. Check existing quantity.
    const existingItem = cart?.items.find(
      (item) => item.dish_id === dish.id
    );

    const newQuantity = (existingItem?.quantity ?? 0) + input.quantity;

    if (newQuantity > 20) {
      throw new AppError(
        400,
        "QUANTITY_LIMIT",
        "Maximum quantity for one dish is 20"
      );
    }

    // 9. Calculate the proposed cart total.
    const currentTotal =
      cart?.items.reduce(
        (total, item) => total + item.unit_price * item.quantity,
        0
      ) ?? 0;

    // Use the saved cart price if this dish is already present.
    const unitPrice = existingItem?.unit_price ?? dish.price;

    const newTotal = currentTotal + unitPrice * input.quantity;

    // 10. Enforce the user's budget.
    if (profile.budget !== null && newTotal > profile.budget) {
      throw new AppError(
        400,
        "BUDGET_EXCEEDED",
        `Adding this dish would exceed your cart budget of ₹${profile.budget}`,
        {
          current_total: currentTotal,
          dish_price: unitPrice,
          quantity: input.quantity,
          new_total: newTotal,
          budget: profile.budget,
        }
      );
    }

    // 11. Create a cart if one does not exist.
    if (!cart) {
      cart = await tx.cart.create({
        data: {
          user_id: userId,
          restaurant_id: dish.restaurant_id,
        },
        include: {
          items: true,
        },
      });
    } else if (!cart.restaurant_id) {
      await tx.cart.update({
        where: { id: cart.id },
        data: { restaurant_id: dish.restaurant_id },
      });
    }

    // 12. Add the dish or increase its quantity.
    if (existingItem) {
      await tx.cartItem.update({
        where: { id: existingItem.id },
        data: {
          quantity: newQuantity,
        },
      });
    } else {
      await tx.cartItem.create({
        data: {
          cart_id: cart.id,
          dish_id: dish.id,
          quantity: input.quantity,
          unit_price: dish.price,
        },
      });
    }
  });

  return getCart(userId);
}

// Update the quantity of an existing cart item.
export async function updateCartItem(
  userId: string,
  itemId: string,
  input: UpdateCartItemInput
) {
  await prisma.$transaction(async (tx) => {
    // 1. Get the user's profile.
    const profile = await tx.userProfile.findUnique({
      where: { user_id: userId },
    });

    if (!profile) {
      throw new AppError(404, "PROFILE_NOT_FOUND", "User profile not found");
    }

    // 2. Find the item only inside this user's active cart.
    const item = await tx.cartItem.findFirst({
      where: {
        id: itemId,
        cart: {
          user_id: userId,
          status: "ACTIVE",
        },
      },
      include: {
        cart: {
          include: {
            items: true,
          },
        },
        dish: {
          include: {
            restaurant: true,
          },
        },
      },
    });

    if (!item) {
      throw new AppError(
        404,
        "CART_ITEM_NOT_FOUND",
        "Cart item not found"
      );
    }

    // 3. Check restaurant availability.
    if (!item.dish.restaurant.is_open) {
      throw new AppError(
        400,
        "RESTAURANT_CLOSED",
        "This restaurant is currently closed"
      );
    }

    // 4. Recheck dietary preference.
    if (
      !isDietAllowed(
        profile.diet,
        item.dish.veg_type,
        item.dish.jain_friendly
      )
    ) {
      throw new AppError(
        403,
        "DIET_RESTRICTION",
        "This dish does not match your dietary preference"
      );
    }

    // 5. Recheck allergens.
    const userAllergens = new Set(
      profile.allergens.map(normalizeAllergen)
    );

    const matchingAllergens = item.dish.allergens.filter((allergen) =>
      userAllergens.has(normalizeAllergen(allergen))
    );

    if (matchingAllergens.length > 0) {
      throw new AppError(
        403,
        "ALLERGEN_RESTRICTION",
        "This dish contains an allergen in your profile",
        { allergens: matchingAllergens }
      );
    }

    // 6. Calculate the total excluding the current item.
    const otherItemsTotal = item.cart.items
      .filter((cartItem) => cartItem.id !== item.id)
      .reduce(
        (total, cartItem) =>
          total + cartItem.unit_price * cartItem.quantity,
        0
      );

    const newTotal =
      otherItemsTotal + item.unit_price * input.quantity;

    // 7. Enforce the budget.
    if (profile.budget !== null && newTotal > profile.budget) {
      throw new AppError(
        400,
        "BUDGET_EXCEEDED",
        `Updating this item would exceed your cart budget of ₹${profile.budget}`,
        {
          current_total:
            otherItemsTotal + item.unit_price * item.quantity,
          new_total: newTotal,
          budget: profile.budget,
        }
      );
    }

    // 8. Save the new quantity.
    await tx.cartItem.update({
      where: { id: item.id },
      data: {
        quantity: input.quantity,
      },
    });
  });

  return getCart(userId);
}

// Remove an item from the user's active cart.
export async function removeCartItem(
  userId: string,
  itemId: string
) {
  await prisma.$transaction(async (tx) => {
    // 1. Find the item inside this user's active cart.
    const item = await tx.cartItem.findFirst({
      where: {
        id: itemId,
        cart: {
          user_id: userId,
          status: "ACTIVE",
        },
      },
    });

    if (!item) {
      throw new AppError(
        404,
        "CART_ITEM_NOT_FOUND",
        "Cart item not found"
      );
    }

    // 2. Delete the item.
    await tx.cartItem.delete({
      where: { id: item.id },
    });

    // 3. Check whether any items remain.
    const remainingItems = await tx.cartItem.count({
      where: {
        cart_id: item.cart_id,
      },
    });

    // 4. If empty, detach the restaurant.
    if (remainingItems === 0) {
      await tx.cart.update({
        where: { id: item.cart_id },
        data: {
          restaurant_id: null,
        },
      });
    }
  });

  return getCart(userId);
}

export async function clearCart(userId: string) {
  await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findFirst({
      where: {
        user_id: userId,
        status: "ACTIVE",
      },
    });

    if (!cart) {
      return;
    }

    await tx.cartItem.deleteMany({
      where: {
        cart_id: cart.id,
      },
    });

    await tx.cart.update({
      where: { id: cart.id },
      data: {
        restaurant_id: null,
      },
    });
  });

  return getCart(userId);
}

