
import { prisma, disconnectPrisma } from "../apps/backend/src/lib/prisma.js";

const API = "http://localhost:3001/api";

let userId: string | undefined;
let orderId: string | undefined;

async function request<T = any>(
  path: string,
  token: string,
  body?: object
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = (await response.json()) as T;

  if (!response.ok) {
    throw new Error(
      `${path} failed (${response.status}): ${JSON.stringify(data)}`
    );
  }

  return data;
}

async function main() {
  try {
    console.log("\n1. Creating isolated evaluator account...");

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
        `Evaluator creation failed (${evaluatorResponse.status})`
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

    console.log("\n2. Finding a Pune restaurant and dish...");

    const restaurant = await prisma.restaurant.findFirst({
      where: { city: "Pune", is_open: true },
      select: { id: true, name: true },
    });

    if (!restaurant) {
      throw new Error("No open Pune restaurant found.");
    }

    const dish = await prisma.dish.findFirst({
      where: { restaurant_id: restaurant.id },
    });

    if (!dish) {
      throw new Error("No dish found for the selected restaurant.");
    }

    console.log(`Using ${restaurant.name} - ${dish.name}`);

    console.log("\n3. Creating an isolated test order...");

    const order = await prisma.order.create({
      data: {
        user_id: userId,
        restaurant_id: restaurant.id,
        status: "CONFIRMED",
        total_amount: dish.price,
        delivery_address: "Pune Central, India",
        items: {
          create: [
            {
              dish_id: dish.id,
              dish_name: dish.name,
              quantity: 1,
              unit_price: dish.price,
              line_total: dish.price,
            },
          ],
        },
      },
    });

    orderId = order.id;

    console.log("Temporary order created.");

    console.log("\n4. Requesting cancellation preview...");

    const preview = await request<{
      data: {
        amount: number;
        current_status: string;
        confirmation: {
          confirmation_id: string;
          expires_at: string;
        };
      };
    }>(`/orders/${orderId}/cancel-preview`, token);

    const confirmationId =
      preview.data?.confirmation?.confirmation_id;

    if (!confirmationId) {
      throw new Error(
        "Cancellation preview did not return a confirmation ID."
      );
    }

    console.log("Preview created successfully.");
    console.log("Order status before confirmation:", preview.data.current_status);
    console.log("Cancellation amount:", preview.data.amount);

    console.log("\n5. Confirming cancellation...");

    const cancellation = await request<{
      message: string;
    }>(
      `/orders/${orderId}/cancel`,
      token,
      { confirmation_id: confirmationId }
    );

    console.log("Cancellation response:", cancellation.message);

    console.log("\n6. Verifying final database status...");

    const updatedOrder = await prisma.order.findUnique({
      where: { id: orderId },
      select: { status: true },
    });

    if (updatedOrder?.status !== "CANCELLED") {
      throw new Error(
        `Expected CANCELLED, received ${updatedOrder?.status}`
      );
    }

    console.log("\nSUCCESS: Cancellation preview and confirmation flow passed.");
    console.log("Final order status:", updatedOrder.status);
  } finally {
    console.log("\nCleaning up temporary test data...");

    try {
      if (orderId) {
        await prisma.order.deleteMany({
          where: { id: orderId },
        });
      }

      if (userId) {
        await prisma.user.deleteMany({
          where: { id: userId },
        });
      }

      console.log("Temporary test data cleaned up.");
    } finally {
      await disconnectPrisma();
    }
  }
}

main().catch((error) => {
  console.error("\nTEST FAILED:", error);
  process.exitCode = 1;
});
