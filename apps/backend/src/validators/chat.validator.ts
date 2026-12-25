
import { z } from "zod";

export const chatMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(4000, "Message is too long"),

    conversationId: z
  .string()
  .min(1, "Conversation ID is required")
  .optional(),

  history: z
    .array(
      z.object({
        role: z.enum(["user", "model"]),
        content: z
          .string()
          .trim()
          .min(1)
          .max(4000),
      })
    )
    .max(20)
    .default([]),
});

export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
