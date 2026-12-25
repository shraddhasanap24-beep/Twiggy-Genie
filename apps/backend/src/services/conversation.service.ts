
import { prisma } from "../lib/prisma.js";

export async function createConversation(userId: string) {
  return prisma.conversation.create({
    data: {
      user_id: userId,
      title: "New chat",
    },
  });
}

export async function getUserConversations(userId: string) {
  return prisma.conversation.findMany({
    where: {
      user_id: userId,
    },
    orderBy: {
      updated_at: "desc",
    },
    select: {
      id: true,
      title: true,
      created_at: true,
      updated_at: true,
    },
  });
}

export async function getConversationMessages(
  userId: string,
  conversationId: string
) {
  return prisma.chatMessage.findMany({
    where: {
      conversation_id: conversationId,
      conversation: {
        user_id: userId,
      },
    },
    orderBy: {
      created_at: "asc",
    },
  });
}

export async function saveChatMessage(
  userId: string,
  conversationId: string,
  role: "user" | "model",
  content: string
) {
  return prisma.chatMessage.create({
    data: {
      role,
      content,
      conversation: {
        connect: {
          id: conversationId,
          user_id: userId,
        },
      },
    },
  });
}
