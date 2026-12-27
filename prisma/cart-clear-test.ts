
import { prisma, disconnectPrisma } from "../apps/backend/src/lib/prisma.js";

const API = "http://localhost:3001/api";

let userId: string | undefined;

async function apiRequest<T = any>(
  path: string,
  token: string,
  method = "GET",
  body?: object
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = (await response.json()) as T;

  if (!response.ok) {
    throw new Error(
      `${method} ${path} failed (${response.status}): ${JSON.stringify(data)}`
    );
  }

  return data;
}

async function main() {
  try {
    console.log("\n1. Creating an isolated evaluator account...");

    const evaluatorResponse = await fetch(`${API}/eval/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diet: "veg",
        allergens: [],
        city: "Pune",
        budget: 1000,
      }),
    });

    if (!evaluatorResponse.ok) {
      throw new Error(
        `Evaluator setup failed (${evaluatorResponse.status})`
      );
    }

    const evaluator = (await evaluatorResponse.json()) as {
      token?: string;
      user_id?: string;
    };

    if (!evaluator.token || !evaluator.user_id) {
      throw new Error("Evaluator response is missing token or user ID.");
    }

    const token = evaluator.token;
    userId = evaluator.user_id;

    console.log("Evaluator account created.");

    console.log("\n2. Finding an open Pune restaurant and vegetarian dish...");

    const dish = await prisma.dish.findFirst({
      where: {
        veg_type: "veg",
        price: { lte: 1000 },
        restaurant: {
          city: "Pune",
          is_open: true,
        },
      },
      include: {
        restaurant: true,
      },
    });

    if (!dish) {
      throw new Error("No suitable open Pune vegetarian dish was found.");
    }

    console.log("Using:", dish.restaurant.name, "-", dish.name);
    console.log("Dish price:", dish.price);

    console.log("\n3. Adding the dish to the evaluator's cart...");

    await apiRequest(
      "/cart/items",
      token,
      "POST",
      { dish_id: dish.id, quantity: 1 }
    );

    const cartBefore = await apiRequest<any>("/cart", token);
    const initialCart = cartBefore.data?.cart;

    if (!initialCart || !initialCart.items || initialCart.items.length === 0) {
      throw new Error("Cart was not populated successfully.");
    }

    console.log("Cart populated successfully.");
    console.log("Items before clearing:", initialCart.item_count);
    console.log("Total before clearing:", initialCart.total_amount);

    console.log("\n4. Requesting clear-cart preview...");

    const previewResponse = await apiRequest<any>(
      "/cart/clear-preview",
      token,
      "POST"
    );

    const preview = previewResponse.data?.preview;
    const confirmationId = preview?.confirmation_id;

    if (!confirmationId) {
      throw new Error("Clear-cart preview did not return a confirmation ID.");
    }

    if (
      preview.item_count !== initialCart.item_count ||
      preview.total_amount !== initialCart.total_amount
    ) {
      throw new Error("Clear-cart preview does not match the current cart.");
    }

    if (preview.requires_explicit_approval !== true) {
      throw new Error("Clear-cart preview did not require explicit approval.");
    }

    console.log("Preview created successfully.");
    console.log("Items to clear:", preview.item_count);
    console.log("Total amount:", preview.total_amount);
    console.log("Explicit approval required:", preview.requires_explicit_approval);

    console.log("\n5. Confirming cart clearing...");

    const clearResponse = await apiRequest<any>(
      "/cart",
      token,
      "DELETE",
      { confirmation_id: confirmationId }
    );

    if (!clearResponse.data?.cart) {
      throw new Error("Clear-cart response did not return the updated cart.");
    }

    console.log("Cart clearing confirmed successfully.");

    console.log("\n6. Verifying the final cart state...");

    const cartAfter = await apiRequest<any>("/cart", token);
    const finalCart = cartAfter.data?.cart;

    if (
      !finalCart ||
      !finalCart.items ||
      finalCart.items.length !== 0 ||
      finalCart.item_count !== 0 ||
      finalCart.total_amount !== 0
    ) {
      throw new Error(
        `Expected an empty cart, received: ${JSON.stringify(finalCart)}`
      );
    }

    console.log("\nSUCCESS: Cart preview and confirmation flow passed.");
    console.log("Final cart status:", finalCart.status);
    console.log("Final item count:", finalCart.item_count);
    console.log("Final total:", finalCart.total_amount);
  } finally {
    console.log("\nCleaning up temporary evaluator data...");

    try {
      if (userId) {
        await prisma.user.deleteMany({ where: { id: userId } });
      }

      console.log("Temporary evaluator data cleaned up.");
    } finally {
      await disconnectPrisma();
    }
  }
}

main().catch((error) => {
  console.error("\nTEST FAILED:", error);
  process.exitCode = 1;
});
