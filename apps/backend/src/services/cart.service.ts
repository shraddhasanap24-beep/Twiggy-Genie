
import {
  findMatchingAllergens,
  isDietAllowed,
} from "@twiggy/safety";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../errors/app-error.js";

import type {
  AddCartItemInput,
  UpdateCartItemInput,
} from "../validators/cart.validator.js";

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

    // 5. Check allergens (using shared alias-aware guardrail).
    const matchingAllergens = findMatchingAllergens(
      profile.allergens,
      dish.allergens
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

    // 5. Recheck allergens (using shared alias-aware guardrail).
    const matchingAllergens = findMatchingAllergens(
      profile.allergens,
      item.dish.allergens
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


// Create a stable snapshot of the cart for confirmation checks.
function createCartSnapshot(cart: {
  id: string;
  restaurant_id: string | null;
  items: {
    id: string;
    dish_id: string;
    quantity: number;
    unit_price: number;
  }[];
}) {
  return JSON.stringify({
    cart_id: cart.id,
    restaurant_id: cart.restaurant_id,
    items: [...cart.items]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((item) => ({
        id: item.id,
        dish_id: item.dish_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      })),
  });
}

// Preview cart clearing. This does NOT modify the cart.
export async function previewClearCart(userId: string) {
  const cart = await prisma.cart.findFirst({
    where: {
      user_id: userId,
      status: "ACTIVE",
    },
    include: {
      items: {
        select: {
          id: true,
          dish_id: true,
          quantity: true,
          unit_price: true,
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new AppError(
      400,
      "CART_EMPTY",
      "Your cart is already empty."
    );
  }

  const totalAmount = cart.items.reduce(
    (total, item) => total + item.quantity * item.unit_price,
    0
  );

  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  const confirmation = await prisma.confirmation.create({
    data: {
      user_id: userId,
      action_type: "CLEAR_CART",
      summary: `Clear ${cart.items.length} cart item(s), worth Rs. ${totalAmount}?`,
      cart_snapshot: createCartSnapshot(cart),
      amount: totalAmount,
      requires_second_confirmation: false,
      expires_at: expiresAt,
    },
  });

  return {
    confirmation_id: confirmation.id,
    action: "CLEAR_CART",
    summary: confirmation.summary,
    item_count: cart.items.length,
    total_amount: totalAmount,
    expires_at: confirmation.expires_at,
    requires_explicit_approval: true,
  };
}

// Clear the cart only after a valid, matching confirmation.
export async function clearCart(
  userId: string,
  confirmationId: string
) {
  const existingConfirmation = await prisma.confirmation.findFirst({
    where: {
      id: confirmationId,
      user_id: userId,
      action_type: "CLEAR_CART",
    },
  });

  if (!existingConfirmation) {
    throw new AppError(
      404,
      "CONFIRMATION_NOT_FOUND",
      "Invalid cart-clearing confirmation ID."
    );
  }

  if (existingConfirmation.status !== "PENDING") {
    throw new AppError(
      400,
      "CONFIRMATION_ALREADY_USED",
      "This confirmation has already been used or rejected."
    );
  }

  if (existingConfirmation.expires_at <= new Date()) {
    await prisma.confirmation.updateMany({
      where: {
        id: confirmationId,
        user_id: userId,
        action_type: "CLEAR_CART",
        status: "PENDING",
        expires_at: {
          lte: new Date(),
        },
      },
      data: {
        status: "EXPIRED",
      },
    });

    throw new AppError(
      400,
      "CONFIRMATION_EXPIRED",
      "Your confirmation has expired. Please preview again."
    );
  }

  await prisma.$transaction(
    async (tx) => {
      const confirmation = await tx.confirmation.findFirst({
        where: {
          id: confirmationId,
          user_id: userId,
          action_type: "CLEAR_CART",
        },
      });

      if (!confirmation || confirmation.status !== "PENDING") {
        throw new AppError(
          400,
          "CONFIRMATION_ALREADY_USED",
          "This confirmation has already been used or rejected."
        );
      }

      const cart = await tx.cart.findFirst({
        where: {
          user_id: userId,
          status: "ACTIVE",
        },
        include: {
          items: {
            select: {
              id: true,
              dish_id: true,
              quantity: true,
              unit_price: true,
            },
          },
        },
      });

      if (
        !cart ||
        cart.items.length === 0 ||
        !confirmation.cart_snapshot ||
        createCartSnapshot(cart) !== confirmation.cart_snapshot
      ) {
        throw new AppError(
          409,
          "CART_CHANGED",
          "Your cart has changed since the preview. Please preview again."
        );
      }

      // Atomically consume the confirmation exactly once.
      const consumed = await tx.confirmation.updateMany({
        where: {
          id: confirmationId,
          user_id: userId,
          action_type: "CLEAR_CART",
          status: "PENDING",
          expires_at: { gt: new Date() },
        },
        data: {
          status: "APPROVED",
          responded_at: new Date(),
        },
      });

      if (consumed.count !== 1) {
        throw new AppError(
          409,
          "CONFIRMATION_ALREADY_USED",
          "This confirmation has already been used."
        );
      }

      await tx.cartItem.deleteMany({
        where: {
          cart_id: cart.id,
        },
      });

      await tx.cart.update({
        where: {
          id: cart.id,
        },
        data: {
          restaurant_id: null,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );

  return getCart(userId);
}
