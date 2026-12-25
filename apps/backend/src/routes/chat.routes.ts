
import { Router } from "express";

import { chatController } from "../controllers/chat.controller.js";
import {
  createConversationController,
  getConversationsController,
  getConversationMessagesController,
} from "../controllers/conversation.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { validateRequest } from "../middleware/validate.js";
import { chatMessageSchema } from "../validators/chat.validator.js";

export const chatRouter = Router();

chatRouter.use(authenticate);

// Conversation management
chatRouter.post("/conversations", createConversationController);
chatRouter.get("/conversations", getConversationsController);
chatRouter.get(
  "/conversations/:id/messages",
  getConversationMessagesController
);

// Existing AI chat endpoint
chatRouter.post(
  "/",
  validateRequest(chatMessageSchema, "body"),
  chatController
);
