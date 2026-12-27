
import express from "express";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

const app = express();

app.use(express.json({ limit: "1mb" }));

const PORT = Number(process.env.PORT ?? 3002);
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3001";

// Verify the user's token through the backend.
async function verifyToken(token: string): Promise<boolean> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.ok;
  } catch {
    return false;
  }
}

// Reusable helper for calling backend APIs.
async function backendRequest(
  path: string,
  token: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
  } = {}
): Promise<unknown> {
  const method = options.method ?? "GET";

  const response = await fetch(`${BACKEND_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
    },
    ...(options.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });

  const responseText = await response.text();

  let result: unknown;

  try {
    result = responseText ? JSON.parse(responseText) : null;
  } catch {
    result = responseText;
  }

  if (!response.ok) {
    throw new Error(
      `Backend request failed (${response.status}): ${
        typeof result === "string"
          ? result
          : JSON.stringify(result)
      }`
    );
  }

  return result;
}

// Convert backend response into MCP content.
function jsonResult(result: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(result, null, 2),
      },
    ],
  };
}

// Create an MCP server for one authenticated user.
function createMcpServer(token: string) {
  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0",
  });

  // TOOL 1: Search restaurants.
  server.registerTool(
    "search_restaurants",
    {
      description:
        "Search restaurants using city, cuisine, availability, dietary, budget, ETA, rating, price band, and search filters.",
      inputSchema: {
        city: z.string().optional(),
        cuisine: z.string().optional(),
        is_open: z.boolean().optional(),
        veg_type: z.enum(["veg", "egg", "nonveg"]).optional(),
        jain_friendly: z.boolean().optional(),
        max_price: z.number().int().positive().optional(),
        max_eta: z.number().int().positive().max(240).optional(),
        min_rating: z.number().min(0).max(5).optional(),
        price_band: z.number().int().min(1).max(4).optional(),
        search: z.string().optional(),
        page: z.number().int().min(1).optional(),
        limit: z.number().int().min(1).max(120).optional(),
      },
    },
    async (input) => {
      const params = new URLSearchParams();

      for (const [key, value] of Object.entries(input)) {
        if (value !== undefined) {
          params.set(key, String(value));
        }
      }

      const query = params.toString();
      const path = `/api/restaurants${query ? `?${query}` : ""}`;

      const result = await backendRequest(path, token);

      return jsonResult(result);
    }
  );

  // TOOL 2: Get a restaurant's personalized menu.
  server.registerTool(
    "get_menu",
    {
      description:
        "Get a restaurant's menu. The backend applies the authenticated user's diet and allergen restrictions.",
      inputSchema: {
        restaurant_id: z.string().min(1).max(32),
        veg_type: z.enum(["veg", "egg", "nonveg"]).optional(),
        jain_friendly: z.boolean().optional(),
        min_price: z.number().int().min(0).optional(),
        max_price: z.number().int().positive().optional(),
        max_spice: z.number().int().min(0).max(5).optional(),
        exclude_allergen: z.string().optional(),
        search: z.string().optional(),
      },
    },
    async (input) => {
      const { restaurant_id, ...filters } = input;
      const params = new URLSearchParams();

      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined) {
          params.set(key, String(value));
        }
      }

      const query = params.toString();

      const path =
        `/api/restaurants/${encodeURIComponent(restaurant_id)}/menu` +
        (query ? `?${query}` : "");
      console.log("[MCP TOOL CALLED] get_menu:", {
  restaurant_id,
  filters: Object.fromEntries(params),
});
      const result = await backendRequest(path, token);

      return jsonResult(result);
    }
  );

  // TOOL 3: Add a dish to the authenticated user's cart.
  server.registerTool(
    "add_to_cart",
    {
      description:
        "Add a dish to the authenticated user's cart using its exact dish_id. IMPORTANT: If the user provides an exact dish ID, call this tool directly with that ID. Do not call get_menu to search for or validate that ID, do not guess the restaurant, and do not substitute another dish. The backend looks up the dish and its actual restaurant and validates diet, allergens, restaurant availability and budget.",
      inputSchema: {
        dish_id: z.string().min(1).max(32),
        quantity: z.number().int().min(1).max(20).default(1),
      },
    },
    async (input) => {
      const result = await backendRequest(
        "/api/cart/items",
        token,
        {
          method: "POST",
          body: input,
        }
      );

      return jsonResult(result);
    }
  );

  // TOOL 4: View the authenticated user's cart.
  server.registerTool(
    "view_cart",
    {
      description:
        "View the authenticated user's active cart, including restaurant, dishes, quantities and total amount.",
      inputSchema: {},
    },
        async () => {
      const result = await backendRequest("/api/cart", token);

      return jsonResult(result);
    }
  );



  // TOOL: Get the authenticated user's saved profile.
  
  // TOOL: Get the authenticated user's saved profile.
  server.registerTool(
    "get_my_profile",
    {
      description:
        "Retrieve the authenticated user's saved delivery profile, including dietary preference, allergens, city, budget and delivery address. Use this tool before checkout when the user has a saved address. Never invent or modify profile information.",
      inputSchema: {},
    },
    async () => {
      console.log("[MCP TOOL CALLED] get_my_profile");

      const result = await backendRequest("/api/profile", token);

      const response = result as {
        data?: {
          profile?: {
            diet: string;
            allergens: string[];
            city: string;
            budget: number | null;
            address: string | null;
          };
        };
      };

      const profile = response.data?.profile;

      if (!profile) {
        throw new Error("Profile data missing from backend response.");
      }

      return jsonResult({
        diet: profile.diet,
        allergens: profile.allergens,
        city: profile.city,
        budget: profile.budget,
        address: profile.address,
      });
    }
  );


  // TOOL: Clear the authenticated user's active cart.

  // TOOL: Preview clearing the authenticated user's active cart.
  server.registerTool(
    "preview_clear_cart",
    {
      description:
        "Create a preview before clearing the authenticated user's cart. This tool does not modify the cart. Always call it first, show the returned item count and total amount to the user, and ask for explicit approval. Never call clear_cart without that approval.",
      inputSchema: {},
    },
    async () => {
      console.log("[MCP TOOL CALLED] preview_clear_cart");

      const result = await backendRequest(
        "/api/cart/clear-preview",
        token,
        {
          method: "POST",
        }
      );

      console.log("[MCP TOOL RESULT] preview_clear_cart:", result);

      return jsonResult(result);
    }
  );


  // TOOL: Clear the authenticated user's active cart after approval.
  server.registerTool(
    "clear_cart",
    {
      description:
        "Clear the authenticated user's active cart using a confirmation_id returned by preview_clear_cart. ONLY call after the user explicitly approves the exact preview. Never invent a confirmation ID or call without approval.",
      inputSchema: {
        confirmation_id: z.string().min(1).max(64),
      },
    },
    async (input) => {
      console.log("[MCP TOOL CALLED] clear_cart");

      const result = await backendRequest(
        "/api/cart",
        token,
        {
          method: "DELETE",
          body: {
            confirmation_id: input.confirmation_id,
          },
        }
      );

      console.log("[MCP TOOL RESULT] clear_cart:", result);

      return jsonResult(result);
    }
  );

  // TOOL 5: Preview the order before placement.
  
server.registerTool(
  "preview_order",
  {
    description:
      "MANDATORY CHECKOUT TOOL. When the user wants to place an order, proceed with checkout by calling this tool BEFORE showing any order preview or asking the user to confirm. Pass delivery_address if provided, or omit it to use the user's saved profile address. This tool fetches the actual cart, validates delivery availability, calculates the real total and ETA, and returns a confirmation_id. Never invent or manually generate an order preview. Never call place_order before this tool succeeds.",
    inputSchema: {
      delivery_address: z.string().min(5).max(300).optional(),
    },
  },
  async (input) => {
    console.log("[MCP TOOL CALLED] preview_order:", input);

    const result = await backendRequest(
      "/api/orders/preview",
      token,
      {
        method: "POST",
        body: input,
      }
    );

    console.log("[MCP TOOL RESULT] preview_order:", result);

    return jsonResult(result);
  }
);


    // TOOL 6: Place an order using a valid confirmation ID.
  server.registerTool(
  "place_order",
  {
    description:
      "Place the authenticated user's order using a valid first confirmation ID. For orders above ₹2,000, the first call returns a second confirmation request. Only call again with second_confirmation_id after the user explicitly approves that additional confirmation.",
    inputSchema: {
      confirmation_id: z.string().min(1).max(64),
      second_confirmation_id: z
        .string()
        .min(1)
        .max(64)
        .optional(),
    },
  },
  async (input) => {
    const result = await backendRequest(
      "/api/orders/place",
      token,
      {
        method: "POST",
        body: input,
      }
    );

    return jsonResult(result);
  }
);

    // TOOL 7: Track an existing order.
  server.registerTool(
    "track_order",
    {
      description:
        "Track an order belonging to the authenticated user. Returns order status, restaurant, items, total and estimated delivery time.",
      inputSchema: {
        order_id: z.string().min(1).max(64),
      },
    },
    async (input) => {
      const result = await backendRequest(
        `/api/orders/${encodeURIComponent(input.order_id)}`,
        token
      );

      return jsonResult(result);
    }
  );

    // TOOL 8: Cancel an existing order.
    // TOOL 8: Preview order cancellation.
  server.registerTool(
    "preview_cancel_order",
    {
      description:
        "Preview cancellation of an eligible order. MUST be called before cancel_order. Show the returned restaurant, amount and order status to the user, then ask for explicit approval. Never cancel based only on this preview.",
      inputSchema: {
        order_id: z.string().min(1).max(64),
      },
    },
    async (input) => {
      const result = await backendRequest(
        `/api/orders/${encodeURIComponent(input.order_id)}/cancel-preview`,
        token,
        {
          method: "POST",
        }
      );

      return jsonResult(result);
    }
  );

  // TOOL 9: Cancel an order using explicit confirmation.
  server.registerTool(
    "cancel_order",
    {
      description:
        "Confirm cancellation of an order. MUST only be called after preview_cancel_order and after the user explicitly approves the cancellation. Pass the confirmation_id returned by the preview. Never invent a confirmation ID or assume approval.",
      inputSchema: {
        order_id: z.string().min(1).max(64),
        confirmation_id: z.string().min(1).max(64),
      },
    },
    async (input) => {
      const result = await backendRequest(
        `/api/orders/${encodeURIComponent(input.order_id)}/cancel`,
        token,
        {
          method: "POST",
          body: {
            confirmation_id: input.confirmation_id,
          },
        }
      );

      return jsonResult(result);
    }
  );

  return server;
}

// Health check.
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "twiggy-mcp-server",
  });
});

// MCP endpoint: one server and transport per authenticated request.
app.post("/mcp", async (req, res) => {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Bearer token required",
    });
    return;
  }

  const token = authorization.slice("Bearer ".length).trim();

  if (!token || !(await verifyToken(token))) {
    res.status(401).json({
      error: "Invalid or expired token",
    });
    return;
  }

  const server = createMcpServer(token);

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  res.on("close", () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP request error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        error: "MCP request failed",
      });
    }
  }
});

// This server uses stateless POST requests.
app.get("/mcp", (_req, res) => {
  res.status(405).json({
    error: "Method not allowed",
  });
});

app.delete("/mcp", (_req, res) => {
  res.status(405).json({
    error: "Method not allowed",
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Twiggy MCP server running on port ${PORT}`);
  console.log(`Backend URL: ${BACKEND_URL}`);
});
