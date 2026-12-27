import {
  getConversationMessages,
  saveChatMessage,
} from "../services/conversation.service.js";
import type { Request, Response } from "express";

import { asyncHandler } from "../middleware/async-handler.js";
import { generateAssistantReply } from "../services/gemini.service.js";
import { createUserMcpClient } from "../services/mcp-client.service.js";
import { prisma } from "../lib/prisma.js";

import { placeOrder } from "../services/order.service.js";

type ChatHistory = {
  role: "user" | "model";
  content: string;
}[];


function isExplicitApproval(message: string): boolean {
  const normalized = message
    .trim()
    .toLowerCase()
    .replace(/[.!?,]+$/g, "")
    .replace(/\s+/g, " ");

  return /^(?:yes|yes please|yeah|yep|sure|confirm|confirmed|approve|approved|place it|place my order|go ahead|proceed|haan|han|haan ji|han ji|ji haan|ji han|हाँ|हां|जी हाँ|जी हां|haan kar do|han kar do|haan kardo|han kardo|हाँ कर दो|हां कर दो|हाँ करदो|हां करदो|haan please|haan order place karo|order place karo|order confirm karo|confirm kar do|confirm karo|kar do|कर दो|ऑर्डर प्लेस करो|ऑर्डर कन्फर्म करो)$/i.test(
    normalized
  );
}

function assistantAskedForOrderApproval(
  history: ChatHistory
): boolean {
  const lastMessage = history[history.length - 1];

  if (!lastMessage || lastMessage.role !== "model") {
    return false;
  }

  return /confirm.{0,80}place.{0,40}order|place.{0,40}order|order.{0,80}confirm.{0,80}place|approve.{0,40}order|additional.{0,40}confirm|additional.{0,40}approval|second.{0,40}confirm|do you approve|kya aap.{0,100}(?:confirm|place)|order.{0,80}(?:confirm|place).{0,80}(?:chahte|karna)/i.test(
    lastMessage.content
  );
}

async function saveAssistantReply(
  userId: string,
  conversationId: string,
  reply: string
) {
  await saveChatMessage(
    userId,
    conversationId,
    "model",
    reply
  );
}
export const chatController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Authentication token required",
      });
      return;
    }

    const accessToken = authorization
      .slice("Bearer ".length)
      .trim();

    const mcpClient = await createUserMcpClient(accessToken);

    try {
      const result = await mcpClient.listTools();

      const message = req.body.message as string;
const conversationId = req.body.conversationId as string;

if (!conversationId) {
  res.status(400).json({
    success: false,
    message: "Conversation ID is required.",
  });
  return;
}

// Verify that this conversation belongs to the logged-in user.
const conversation = await prisma.conversation.findFirst({
  where: {
    id: conversationId,
    user_id: userId,
  },
  select: {
    id: true,
  },
});

if (!conversation) {
  res.status(404).json({
    success: false,
    message: "Conversation not found.",
  });
  return;
}

// Load previous messages from PostgreSQL.
const previousMessages = await getConversationMessages(
  userId,
  conversationId
);

const history: ChatHistory = previousMessages.map((item) => ({
  role: item.role,
  content: item.content,
}));

// Save the new user message.
await saveChatMessage(
  userId,
  conversationId,
  "user",
  message
);

      // Handle explicit order approval.
      if (
        isExplicitApproval(message) &&
        assistantAskedForOrderApproval(history)
      ) {
        const pendingConfirmations =
          await prisma.confirmation.findMany({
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
                select: {
                  status: true,
                },
              },
            },
          });

        const pendingConfirmation =
          pendingConfirmations
            .filter(
              (item) =>
                item.order?.status === "PENDING_CONFIRMATION"
            )
            .sort(
              (a, b) =>
                b.expires_at.getTime() -
                a.expires_at.getTime()
            )[0];

        if (!pendingConfirmation) {
          const reply =
  "I couldn't find an active order confirmation. Let's create a fresh order preview first.";

await saveAssistantReply(userId, conversationId, reply);
          res.status(200).json({
            success: true,
            data: {
  reply,
  availableTools: result.tools.map(
                (tool) => tool.name
              ),
            },
          });
          return;
        }

        const lastAssistantMessage =
          history[history.length - 1].content;

        const isSecondApproval =
          /additional.*confirm|additional.*approval|second.*confirm|approve.*additional/i.test(
            lastAssistantMessage
          );

        let secondConfirmationId: string | undefined;

        if (isSecondApproval) {
          const secondConfirmations =
            await prisma.confirmation.findMany({
              where: {
                user_id: userId,
                order_id: pendingConfirmation.order_id,
                action_type: "HIGH_VALUE_ORDER",
                status: "PENDING",
                expires_at: {
                  gt: new Date(),
                },
              },
            });

          const secondConfirmation =
            secondConfirmations.sort(
              (a, b) =>
                b.expires_at.getTime() -
                a.expires_at.getTime()
            )[0];

          if (!secondConfirmation) {
            const reply =
  "Your additional confirmation is missing or expired. Please create a fresh order preview.";

await saveAssistantReply(userId, conversationId, reply);
            res.status(200).json({
              success: true,
              data: {
  reply,
  availableTools: result.tools.map(
                  (tool) => tool.name
                ),
              },
            });
            return;
          }

          secondConfirmationId = secondConfirmation.id;
        }

        console.log("[CHAT CHECKOUT] Explicit approval received");

        const orderResult = await placeOrder(userId, {
          confirmation_id: pendingConfirmation.id,
          ...(secondConfirmationId
            ? {
                second_confirmation_id: secondConfirmationId,
              }
            : {}),
        });

        // High-value order needs a second approval.
        if (
          "requires_second_confirmation" in orderResult &&
          orderResult.requires_second_confirmation
        ) {
         const reply =
  `Your order total is ₹${orderResult.amount}, which exceeds ₹2,000. ` +
  "I need one additional explicit approval before placing it. Do you approve?";

await saveAssistantReply(userId, conversationId, reply);

res.status(200).json({
  success: true,
  data: {
    reply,
    availableTools: result.tools.map(
      (tool) => tool.name
    ),
  },
});
return;
        }

        // Verify that the service returned an actual order.
        if (!("order" in orderResult) || !orderResult.order) {
          throw new Error(
            "Order placement returned no order data."
          );
        }

        const placedOrder = orderResult.order;

        console.log(
          "[CHAT CHECKOUT] Order placed:",
          placedOrder.id
        );

        const reply =
  `Your order has been placed successfully!\n\n` +
  `Order ID: ${placedOrder.id}\n` +
  `Restaurant: ${placedOrder.restaurant.name}\n` +
  `Total: ₹${placedOrder.total_amount}\n` +
  `Estimated ETA: ${placedOrder.estimated_eta_minutes} minutes.`;

await saveAssistantReply(userId, conversationId, reply);

res.status(200).json({
  success: true,
  data: {
    reply,
    availableTools: result.tools.map(
      (tool) => tool.name
    ),
  },
});

        return;
      }

      // Normal conversation continues through Gemini and MCP.
      let reply: string;

      try {
        reply = await generateAssistantReply(
          message,
          mcpClient,
          history
        );
      } catch (error) {
        console.error("[CHAT GEMINI ERROR]", error);
        throw error;
      }
      await saveAssistantReply(userId, conversationId, reply);
     res.status(200).json({
        success: true,
       data: {
  reply,
  availableTools: result.tools.map(
            (tool) => tool.name
          ),
        },
      });
    } finally {
      await mcpClient.close();
    }
  }
);
