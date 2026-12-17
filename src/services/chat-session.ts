import "server-only";

import prisma from "@/lib/prisma-client";
import { Prisma } from "@/prisma/types/client";

export async function createChatSession(
  data: Prisma.ChatSessionUncheckedCreateInput
) {
  return prisma.chatSession.create({ data });
}

export async function getChatSession({
  id,
  userId,
}: {
  id: string;
  userId: string;
}) {
  return prisma.chatSession.findUnique({
    where: { id, userId },
  });
}

export async function listChatSessions(userId: string) {
  return prisma.chatSession.findMany({
    where: { userId },
    orderBy: { lastMessageAt: "desc" },
  });
}

export async function updateChatSession({
  id,
  userId,
  data,
}: {
  id: string;
  userId: string;
  data: Prisma.ChatSessionUpdateInput;
}) {
  return prisma.chatSession.update({
    where: { id, userId },
    data: {
      ...data,
      ...(data.status !== undefined && { statusUpdatedAt: new Date() }),
    },
  });
}

export async function deleteChatSession({
  id,
  userId,
}: {
  id: string;
  userId: string;
}) {
  return prisma.chatSession.delete({
    where: { id, userId },
  });
}

export async function deleteAllChatSessions(userId: string) {
  return prisma.chatSession.deleteMany({
    where: { userId, isArchived: true },
  });
}
