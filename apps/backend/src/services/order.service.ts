
import {
  calculateDeliveryEtaMinutes,
  findMatchingAllergens,
  isDietAllowed,
  resolveLocationCoordinates,
} from "@twiggy/safety";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../errors/app-error.js";

import type {
  PreviewOrderInput,
  PlaceOrderInput,
} from "../validators/order.validator.js";

// --------------------------------------------------
// 2. ADDRESS NORMALIZATION
// --------------------------------------------------

function normalizeAddress(address: string): string {
  return address
    .toLowerCase()
    .trim()
    .replace(/\s*,\s*/g, ",")
    .replace(/\s+/g, " ");
}

// --------------------------------------------------
// 3. CART SNAPSHOT
// --------------------------------------------------

function createCartSnapshot(
  items: {
    dish_id: string;
    quantity: number;
    unit_price: number;
  }[]
) {
  return items
    .map((item) => ({
      dish_id: item.dish_id,
      quantity: item.quantity,
      unit_price: item.unit_price,
    }))
    .sort((a, b) => a.dish_id.localeCompare(b.dish_id));
}

// --------------------------------------------------
// 5. CHECK DIET AND ALLERGEN RESTRICTIONS
// --------------------------------------------------

function validateCartSafety(
  profile: {
    diet: string;
    allergens: string[];
  },
  items: {
    dish: {
      name: string;
      veg_type: string;
      jain_friendly: boolean;
      allergens: string[];
    };
  }[]
): void {
  for (const item of items) {
    const dish = item.dish;

    if (
      !isDietAllowed(
        profile.diet,
        dish.veg_type,
        dish.jain_friendly
      )
    ) {
      throw new AppError(
        403,
        "DIET_RESTRICTION",
        `${dish.name} does not match your dietary preference`
      );
    }

    const matchingAllergens = findMatchingAllergens(
      profile.allergens,
      dish.allergens
    );

    if (matchingAllergens.length > 0) {
      throw new AppError(
        403,
        "ALLERGEN_RESTRICTION",
        `${dish.name} contains an allergen in your profile`,
        {
          allergens: matchingAllergens,
        }
      );
    }
  }
}

// --------------------------------------------------
// 6. DELIVERY CITY VALIDATION
// --------------------------------------------------

function validateDeliveryCity(
  restaurantCity: string,
  deliveryCity: string
): void {
  const normalizedRestaurantCity = restaurantCity
    .trim()
    .toLowerCase();

  const normalizedDeliveryCity = deliveryCity
    .trim()
    .toLowerCase();

  if (
    normalizedRestaurantCity !== normalizedDeliveryCity
  ) {
    throw new AppError(
      400,
      "RESTAURANT_OUT_OF_DELIVERY_AREA",
      "This restaurant does not deliver to your city",
      {
        restaurant_city: restaurantCity,
        delivery_city: deliveryCity,
      }
    );
  }
}

// --------------------------------------------------
// 9. CREATE ORDER PREVIEW
// --------------------------------------------------

export async function previewOrder(
  userId: string,
  input: PreviewOrderInput
) {
  return prisma.$transaction(async (tx) => {
    // Find user profile.
    const profile = await tx.userProfile.findUnique({
      where: {
        user_id: userId,
      },
    });

    if (!profile) {
      throw new AppError(
        404,
        "PROFILE_NOT_FOUND",
        "User profile not found"
      );
    }

    // Find active cart.
    const cart = await tx.cart.findFirst({
      where: {
        user_id: userId,
        status: "ACTIVE",
      },
      include: {
        restaurant: true,
        items: {
          include: {
            dish: true,
          },
        },
      },
    });

    if (
      !cart ||
      cart.items.length === 0 ||
      !cart.restaurant
    ) {
      throw new AppError(
        400,
        "EMPTY_CART",
        "Your cart is empty"
      );
    }

    // Check restaurant availability.
    if (!cart.restaurant.is_open) {
      throw new AppError(
        400,
        "RESTAURANT_CLOSED",
        "This restaurant is currently closed"
      );
    }

    // Validate delivery city.
    validateDeliveryCity(
      cart.restaurant.city,
      profile.city
    );

    // Resolve delivery address.
    const deliveryAddress =
      input.delivery_address?.trim() || profile.address;

    if (!deliveryAddress) {
      throw new AppError(
        400,
        "DELIVERY_ADDRESS_REQUIRED",
        "Please provide a delivery address"
      );
    }

    // Recheck dietary restrictions and allergens.
    validateCartSafety(profile, cart.items);

    // Calculate total using saved cart prices.
    const totalAmount = cart.items.reduce(
      (total, item) =>
        total + item.unit_price * item.quantity,
      0
    );

    // Enforce user budget.
    if (
      profile.budget !== null &&
      totalAmount > profile.budget
    ) {
      throw new AppError(
        400,
        "BUDGET_EXCEEDED",
        "Your order exceeds your profile budget",
        {
          total_amount: totalAmount,
          budget: profile.budget,
        }
      );
    }

    // Resolve delivery coordinates server-side when not explicitly saved.
    const deliveryCoords =
      profile.lat !== null && profile.lng !== null
        ? { lat: profile.lat, lng: profile.lng }
        : resolveLocationCoordinates(profile.city, deliveryAddress);

    // Calculate ETA using shared distance + prep formula.
    const estimatedEta = calculateDeliveryEtaMinutes(
      cart.items.map((item) => item.dish.prep_minutes),
      cart.restaurant.lat,
      cart.restaurant.lng,
      deliveryCoords.lat,
      deliveryCoords.lng
    );

    // --------------------------------------------------
    // PREVENT DUPLICATE ORDER PREVIEWS
    // --------------------------------------------------

    const currentCartSnapshot = createCartSnapshot(
      cart.items.map((item) => ({
        dish_id: item.dish_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      }))
    );

    const existingConfirmations =
      await tx.confirmation.findMany({
        where: {
          user_id: userId,
          action_type: "PLACE_ORDER",
          status: "PENDING",
          expires_at: {
            gt: new Date(),
          },
        },
        include: {
          order: {
            include: {
              restaurant: {
                select: {
                  id: true,
                  name: true,
                },
              },
              items: true,
            },
          },
        },
      });

    const matchingConfirmation = existingConfirmations
      .filter((confirmation) => {
        const existingOrder = confirmation.order;

        if (
         !existingOrder ||
!existingOrder.delivery_address ||
existingOrder.status !== "PENDING_CONFIRMATION" ||
existingOrder.restaurant_id !== cart.restaurant!.id ||
existingOrder.total_amount !== totalAmount ||
normalizeAddress(existingOrder.delivery_address) !==
  normalizeAddress(deliveryAddress)
        ) {
          return false;
        }

        const existingSnapshot = createCartSnapshot(
          existingOrder.items.map((item) => ({
            dish_id: item.dish_id,
            quantity: item.quantity,
            unit_price: item.unit_price,
          }))
        );

        return (
          JSON.stringify(existingSnapshot) ===
          JSON.stringify(currentCartSnapshot)
        );
      })
      .sort(
        (a, b) =>
          b.expires_at.getTime() - a.expires_at.getTime()
      )[0];

    // Reuse the existing valid preview.
    if (matchingConfirmation?.order) {
      console.log(
        "[CHECKOUT] Reusing existing order preview:",
        matchingConfirmation.order.id
      );

      return {
        order: {
          id: matchingConfirmation.order.id,
          restaurant: matchingConfirmation.order.restaurant,
          items: matchingConfirmation.order.items,
          total_amount:
            matchingConfirmation.order.total_amount,
          estimated_eta_minutes:
            matchingConfirmation.order.estimated_eta_minutes,
          delivery_address:
            matchingConfirmation.order.delivery_address,
          status: matchingConfirmation.order.status,
        },
        confirmation: {
          confirmation_id: matchingConfirmation.id,
          expires_at: matchingConfirmation.expires_at,
          requires_second_confirmation:
            matchingConfirmation.requires_second_confirmation,
        },
        message:
          "Your existing order preview is still valid. Please review and confirm it.",
      };
    }

    // --------------------------------------------------
    // CREATE NEW ORDER PREVIEW
    // --------------------------------------------------

    const order = await tx.order.create({
      data: {
        user_id: userId,
        restaurant_id: cart.restaurant.id,
        status: "PENDING_CONFIRMATION",
        total_amount: totalAmount,
        estimated_eta_minutes: estimatedEta,
        delivery_address: deliveryAddress,
        items: {
          create: cart.items.map((item) => ({
            dish_id: item.dish_id,
            dish_name: item.dish.name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            line_total:
              item.unit_price * item.quantity,
          })),
        },
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
        items: true,
      },
    });

    // Create confirmation valid for 10 minutes.
    const expiresAt = new Date(
      Date.now() + 10 * 60 * 1000
    );

    const requiresSecondConfirmation =
      totalAmount > 2000;

    const confirmation = await tx.confirmation.create({
      data: {
        user_id: userId,
        order_id: order.id,
        action_type: "PLACE_ORDER",
        summary: `Order from ${cart.restaurant.name} for ₹${totalAmount}`,
        amount: totalAmount,
        requires_second_confirmation:
          requiresSecondConfirmation,
        expires_at: expiresAt,
      },
    });

    return {
      order: {
        id: order.id,
        restaurant: order.restaurant,
        items: order.items,
        total_amount: order.total_amount,
        estimated_eta_minutes:
          order.estimated_eta_minutes,
        delivery_address: order.delivery_address,
        status: order.status,
      },
      confirmation: {
        confirmation_id: confirmation.id,
        expires_at: confirmation.expires_at,
        requires_second_confirmation:
          requiresSecondConfirmation,
      },
      message:
        "Review your order and confirm before placing it.",
    };
  });
}

// --------------------------------------------------
// 10. PLACE ORDER
// --------------------------------------------------

export async function placeOrder(
  userId: string,
  input: PlaceOrderInput
) {
  // Check confirmation before transaction.
  const existingConfirmation =
    await prisma.confirmation.findFirst({
      where: {
        id: input.confirmation_id,
        user_id: userId,
        action_type: "PLACE_ORDER",
      },
    });

  if (!existingConfirmation) {
    throw new AppError(
      404,
      "CONFIRMATION_NOT_FOUND",
      "Invalid confirmation ID"
    );
  }

  // Mark expired confirmations outside the transaction.
  if (
    existingConfirmation.status === "PENDING" &&
    existingConfirmation.expires_at <= new Date()
  ) {
    await prisma.confirmation.updateMany({
      where: {
        id: existingConfirmation.id,
        user_id: userId,
        status: "PENDING",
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

  return prisma.$transaction(async (tx) => {
    // Re-fetch confirmation inside transaction.
    const confirmation =
      await tx.confirmation.findFirst({
        where: {
          id: input.confirmation_id,
          user_id: userId,
          action_type: "PLACE_ORDER",
        },
        include: {
          order: {
            include: {
              items: true,
              restaurant: true,
            },
          },
        },
      });

    if (!confirmation || !confirmation.order) {
      throw new AppError(
        404,
        "CONFIRMATION_NOT_FOUND",
        "Invalid confirmation ID"
      );
    }

    if (confirmation.status !== "PENDING") {
      throw new AppError(
        400,
        "CONFIRMATION_ALREADY_USED",
        "This confirmation has already been used or rejected"
      );
    }

    if (confirmation.expires_at <= new Date()) {
      throw new AppError(
        400,
        "CONFIRMATION_EXPIRED",
        "Your confirmation has expired. Please preview again."
      );
    }

    // --------------------------------------------------
    // HIGH-VALUE ORDER CONFIRMATION
    // --------------------------------------------------

    if (confirmation.requires_second_confirmation) {
      // First call: create or reuse second confirmation.
      if (!input.second_confirmation_id) {
        let secondConfirmation =
          await tx.confirmation.findFirst({
            where: {
              user_id: userId,
              order_id: confirmation.order_id,
              action_type: "HIGH_VALUE_ORDER",
              status: "PENDING",
            },
          });

        if (
          !secondConfirmation ||
          secondConfirmation.expires_at <= new Date()
        ) {
          if (secondConfirmation) {
            await tx.confirmation.update({
              where: {
                id: secondConfirmation.id,
              },
              data: {
                status: "EXPIRED",
              },
            });
          }

          secondConfirmation =
            await tx.confirmation.create({
              data: {
                user_id: userId,
                order_id: confirmation.order_id,
                action_type: "HIGH_VALUE_ORDER",
                summary: `Additional approval required for order of ₹${confirmation.amount}`,
                amount: confirmation.amount,
                expires_at: new Date(
                  Date.now() + 10 * 60 * 1000
                ),
              },
            });
        }

        return {
          requires_second_confirmation: true,
          order_id: confirmation.order_id,
          amount: confirmation.amount,
          second_confirmation: {
            confirmation_id: secondConfirmation.id,
            expires_at: secondConfirmation.expires_at,
          },
          message:
            "This order exceeds ₹2,000. Please explicitly approve the additional confirmation before placing it.",
        };
      }

      // Second call: validate additional approval.
      const secondConfirmation =
        await tx.confirmation.findFirst({
          where: {
            id: input.second_confirmation_id,
            user_id: userId,
            order_id: confirmation.order_id,
            action_type: "HIGH_VALUE_ORDER",
            amount: confirmation.amount,
            status: "PENDING",
          },
        });

      if (!secondConfirmation) {
        throw new AppError(
          403,
          "SECOND_CONFIRMATION_INVALID",
          "Invalid or already-used second confirmation."
        );
      }

      if (secondConfirmation.expires_at <= new Date()) {
        throw new AppError(
          400,
          "SECOND_CONFIRMATION_EXPIRED",
          "Your additional confirmation has expired. Please preview again."
        );
      }
    }

    const order = confirmation.order;

    // Check order is still awaiting confirmation.
    if (order.status !== "PENDING_CONFIRMATION") {
      throw new AppError(
        400,
        "ORDER_NOT_PENDING",
        "This order is no longer awaiting confirmation"
      );
    }

    // Check restaurant availability again.
    if (!order.restaurant.is_open) {
      throw new AppError(
        400,
        "RESTAURANT_CLOSED",
        "This restaurant is currently closed"
      );
    }

    // Fetch latest profile.
    const profile = await tx.userProfile.findUnique({
      where: {
        user_id: userId,
      },
    });

    if (!profile) {
      throw new AppError(
        404,
        "PROFILE_NOT_FOUND",
        "User profile not found"
      );
    }

    // Recheck delivery city.
    validateDeliveryCity(
      order.restaurant.city,
      profile.city
    );

    // Check budget against current profile.
    if (
      profile.budget !== null &&
      order.total_amount > profile.budget
    ) {
      throw new AppError(
        400,
        "BUDGET_EXCEEDED",
        "Your order exceeds your current profile budget",
        {
          total_amount: order.total_amount,
          budget: profile.budget,
        }
      );
    }

    // Find active cart.
    const cart = await tx.cart.findFirst({
      where: {
        user_id: userId,
        status: "ACTIVE",
      },
      include: {
        items: {
          include: {
            dish: true,
          },
        },
      },
    });

    if (!cart) {
      throw new AppError(
        400,
        "CART_CHANGED",
        "Your cart no longer matches the preview"
      );
    }

    // Ensure cart belongs to previewed restaurant.
    if (cart.restaurant_id !== order.restaurant_id) {
      throw new AppError(
        409,
        "CART_CHANGED",
        "Your restaurant changed after preview. Please preview again."
      );
    }

    // Revalidate diet and allergens.
    validateCartSafety(profile, cart.items);

    // Compare current cart with order snapshot.
    const cartSnapshot = createCartSnapshot(
      cart.items.map((item) => ({
        dish_id: item.dish_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      }))
    );

    const orderSnapshot = createCartSnapshot(
      order.items.map((item) => ({
        dish_id: item.dish_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      }))
    );

    if (
      JSON.stringify(cartSnapshot) !==
      JSON.stringify(orderSnapshot)
    ) {
      throw new AppError(
        409,
        "CART_CHANGED",
        "Your cart changed after preview. Please preview again."
      );
    }

    // Verify amount.
    if (order.total_amount !== confirmation.amount) {
      throw new AppError(
        409,
        "AMOUNT_MISMATCH",
        "Order amount does not match confirmation"
      );
    }

    // --------------------------------------------------
    // ATOMICALLY CLAIM SECOND CONFIRMATION
    // --------------------------------------------------

    if (confirmation.requires_second_confirmation) {
      const secondConfirmationUpdate =
        await tx.confirmation.updateMany({
          where: {
            id: input.second_confirmation_id!,
            user_id: userId,
            order_id: confirmation.order_id,
            action_type: "HIGH_VALUE_ORDER",
            amount: confirmation.amount,
            status: "PENDING",
            expires_at: {
              gt: new Date(),
            },
          },
          data: {
            status: "APPROVED",
            responded_at: new Date(),
          },
        });

      if (secondConfirmationUpdate.count !== 1) {
        throw new AppError(
          409,
          "SECOND_CONFIRMATION_ALREADY_USED",
          "The additional confirmation has expired or has already been used."
        );
      }
    }

    // --------------------------------------------------
    // ATOMICALLY CLAIM FIRST CONFIRMATION
    // --------------------------------------------------

    const confirmationUpdate =
      await tx.confirmation.updateMany({
        where: {
          id: confirmation.id,
          user_id: userId,
          status: "PENDING",
          expires_at: {
            gt: new Date(),
          },
        },
        data: {
          status: "APPROVED",
          responded_at: new Date(),
        },
      });

    if (confirmationUpdate.count !== 1) {
      throw new AppError(
        409,
        "CONFIRMATION_ALREADY_USED",
        "This confirmation has expired or has already been used"
      );
    }

    // Confirm order.
    const updatedOrder = await tx.order.update({
      where: {
        id: order.id,
      },
      data: {
        status: "CONFIRMED",
        placed_at: new Date(),
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
          },
        },
        items: true,
      },
    });

    // Check out cart.
    await tx.cart.update({
      where: {
        id: cart.id,
      },
      data: {
        status: "CHECKED_OUT",
      },
    });

    return {
      order: updatedOrder,
      message:
        "Your order has been placed successfully!",
    };
  });
}

// --------------------------------------------------
// 11. TRACK ORDER
// --------------------------------------------------

export async function trackOrder(
  userId: string,
  orderId: string
) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      user_id: userId,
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
      items: true,
    },
  });

  if (!order) {
    throw new AppError(
      404,
      "ORDER_NOT_FOUND",
      "Order not found"
    );
  }

  return {
    order_id: order.id,
    status: order.status,
    restaurant: order.restaurant,
    items: order.items,
    total_amount: order.total_amount,
    estimated_eta_minutes:
      order.estimated_eta_minutes,
    delivery_address: order.delivery_address,
    placed_at: order.placed_at,
  };
}

// --------------------------------------------------
// 12. CANCEL ORDER
// --------------------------------------------------

export async function previewCancelOrder(
  userId: string,
  orderId: string
) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      user_id: userId,
    },
    include: {
      restaurant: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
  }

  if (
    order.status !== "PENDING_CONFIRMATION" &&
    order.status !== "CONFIRMED"
  ) {
    throw new AppError(
      400,
      "ORDER_CANNOT_BE_CANCELLED",
      `Order cannot be cancelled in ${order.status} status`
    );
  }

  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  const confirmation = await prisma.confirmation.create({
    data: {
      user_id: userId,
      order_id: order.id,
      action_type: "CANCEL_ORDER",
      summary: `Cancel order from ${order.restaurant.name} worth Rs. ${order.total_amount}?`,
      amount: order.total_amount,
      expires_at: expiresAt,
    },
  });

  return {
    order_id: order.id,
    restaurant: order.restaurant.name,
    amount: order.total_amount,
    current_status: order.status,
    confirmation: {
      confirmation_id: confirmation.id,
      expires_at: confirmation.expires_at,
    },
    message: "Review this cancellation and explicitly confirm before proceeding.",
  };
}


export async function cancelOrder(
  userId: string,
  orderId: string,
  confirmationId: string
) {
  // Mark an expired confirmation outside the transaction.
  const expired = await prisma.confirmation.updateMany({
    where: {
      id: confirmationId,
      user_id: userId,
      order_id: orderId,
      action_type: "CANCEL_ORDER",
      status: "PENDING",
      expires_at: {
        lte: new Date(),
      },
    },
    data: {
      status: "EXPIRED",
    },
  });

  if (expired.count === 1) {
    throw new AppError(
      400,
      "CONFIRMATION_EXPIRED",
      "Cancellation confirmation has expired"
    );
  }

  return prisma.$transaction(async (tx) => {
    const confirmation = await tx.confirmation.findFirst({
      where: {
        id: confirmationId,
        user_id: userId,
        order_id: orderId,
        action_type: "CANCEL_ORDER",
        status: "PENDING",
      },
    });

    if (!confirmation) {
      throw new AppError(
        404,
        "CONFIRMATION_NOT_FOUND",
        "Valid cancellation confirmation not found"
      );
    }

    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        user_id: userId,
      },
    });

    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    if (
      order.status !== "PENDING_CONFIRMATION" &&
      order.status !== "CONFIRMED"
    ) {
      throw new AppError(
        400,
        "ORDER_CANNOT_BE_CANCELLED",
        `Order cannot be cancelled in ${order.status} status`
      );
    }

    const claimed = await tx.confirmation.updateMany({
      where: {
        id: confirmation.id,
        user_id: userId,
        order_id: orderId,
        action_type: "CANCEL_ORDER",
        status: "PENDING",
        expires_at: {
          gt: new Date(),
        },
      },
      data: {
        status: "APPROVED",
        responded_at: new Date(),
      },
    });

    if (claimed.count !== 1) {
      throw new AppError(
        409,
        "CONFIRMATION_EXPIRED_OR_USED",
        "Cancellation confirmation is no longer valid. Please preview again."
      );
    }

    const updatedOrder = await tx.order.updateMany({
      where: {
        id: order.id,
        user_id: userId,
        status: order.status,
      },
      data: {
        status: "CANCELLED",
      },
    });

    if (updatedOrder.count !== 1) {
      throw new AppError(
        409,
        "ORDER_STATUS_CHANGED",
        "Order status changed. Please check the order again."
      );
    }

    await tx.confirmation.updateMany({
      where: {
        order_id: order.id,
        user_id: userId,
        status: "PENDING",
      },
      data: {
        status: "REJECTED",
        responded_at: new Date(),
      },
    });

    return {
      order_id: order.id,
      status: "CANCELLED",
      message: "Your order has been cancelled successfully.",
    };
  });
}

// --------------------------------------------------
// 13. ORDER STATUS SIMULATOR
// --------------------------------------------------

export async function simulateOrderStatus(
  userId: string,
  orderId: string
) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      user_id: userId,
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (!order) {
    throw new AppError(
      404,
      "ORDER_NOT_FOUND",
      "Order not found"
    );
  }

  const nextStatus: Record<string, string> = {
    CONFIRMED: "PREPARING",
    PREPARING: "OUT_FOR_DELIVERY",
    OUT_FOR_DELIVERY: "DELIVERED",
  };

  const next = nextStatus[order.status];

  if (!next) {
    throw new AppError(
      400,
      "ORDER_STATUS_CANNOT_ADVANCE",
      `Order cannot advance from ${order.status}`
    );
  }

  // Only advance if status has not changed since read.
  const updated = await prisma.order.updateMany({
    where: {
      id: orderId,
      user_id: userId,
      status: order.status as
        | "CONFIRMED"
        | "PREPARING"
        | "OUT_FOR_DELIVERY",
    },
    data: {
      status: next as
        | "PREPARING"
        | "OUT_FOR_DELIVERY"
        | "DELIVERED",
    },
  });

  if (updated.count !== 1) {
    throw new AppError(
      409,
      "ORDER_STATUS_CHANGED",
      "Order status changed. Please fetch the order and try again."
    );
  }

  return {
    ...(await trackOrder(userId, orderId)),
    message: `Order status updated to ${next}`,
  };
}

// --------------------------------------------------
// 14. GET ORDER HISTORY
// --------------------------------------------------

export async function getOrderHistory(userId: string) {
  const orders = await prisma.order.findMany({
    where: {
      user_id: userId,
    },
    include: {
      restaurant: {
        select: {
          id: true,
          name: true,
          city: true,
        },
      },
      items: true,
    },
    orderBy: {
      created_at: "desc",
    },
  });

  return orders.map((order) => ({
    order_id: order.id,
    status: order.status,
    restaurant: order.restaurant,
    items: order.items,
    total_amount: order.total_amount,
    estimated_eta_minutes: order.estimated_eta_minutes,
    delivery_address: order.delivery_address,
    placed_at: order.placed_at,
  }));
}

