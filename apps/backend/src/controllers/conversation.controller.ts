
import type { Request, Response } from "express";

import { asyncHandler } from "../middleware/async-handler.js";
import {
  createConversation,
  getUserConversations,
  getConversationMessages,
} from "../services/conversation.service.js";

export const createConversationController = asyncHandler(
  async (req: Request, res: Response) => {
    const conversation = await createConversation(req.user!.id);

    res.status(201).json({
      success: true,
      data: conversation,
    });
  }
);

export const getConversationsController = asyncHandler(
  async (req: Request, res: Response) => {
    const conversations = await getUserConversations(req.user!.id);

    res.status(200).json({
      success: true,
      data: conversations,
    });
  }
);

export const getConversationMessagesController = asyncHandler(
  async (req: Request, res: Response) => {
    const conversationId = req.params.id;

    const messages = await getConversationMessages(
      req.user!.id,
      conversationId
    );

    res.status(200).json({
      success: true,
      data: messages,
    });
  }
);
