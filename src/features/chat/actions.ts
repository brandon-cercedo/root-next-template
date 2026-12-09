"use server";

import { revalidatePath } from "next/cache";

import { getUser, getUserId } from "@/actions/db/user";
import { paths } from "@/lib/config/paths";
import {
  createChatSession,
  deleteAllChatSessions,
  deleteChatSession,
  getChatSession,
  updateChatSession,
} from "@/services/chat-session";

import {
  CreateChatSessionSchema,
  ForkChatSessionSchema,
  UpdateChatMessageSchema,
} from "./schema/chat";
import { getLastMessageAt } from "./utils";

import type {
  ChatSessionStatus,
  Prisma,
} from "@/prisma/types/generated/browser";
import type { ChatUIMessage } from "@/types/chat";

export async function handleCreateChatSession(params: {
  id: string;
  title: string;
  message: ChatUIMessage;
}) {
  const user = await getUser();
  if (!user) {
    console.error("[handleCreateChatSession] User not authenticated");
    return { success: false, message: "Unauthorized" };
  }

  const parsed = CreateChatSessionSchema.safeParse(params);
  if (!parsed.success) {
    console.error("[handleCreateChatSession] Invalid data", parsed.error);
    return { success: false, message: "Invalid chat session data" };
  }
  const data = parsed.data;
  const messages = [data.message as ChatUIMessage];

  try {
    await createChatSession({
      id: data.id,
      title: data.title,
      userId: user.id,
      messages,
      status: "submitted",
      lastMessageAt: getLastMessageAt(messages),
    });
  } catch (error) {
    console.error("[handleCreateChatSession] Failed to create", error);
    return { success: false, message: "Failed to create chat" };
  }

  revalidatePath(paths.dashboard.home(), "layout");

  return { success: true, id: data.id };
}

export async function handleUpdateChatMessage(params: {
  id: string;
  status: ChatSessionStatus;
  messages: ChatUIMessage[];
  actions?: PrismaJson.ChatSessionActions;
}) {
  const userId = await getUserId();
  if (!userId) {
    console.error("[handleUpdateChatMessage] User not authenticated");
    return { success: false, message: "Unauthorized" };
  }

  const parsed = UpdateChatMessageSchema.safeParse(params);
  if (!parsed.success) {
    console.error("[handleUpdateChatMessage] Invalid data", parsed.error);
    return { success: false, message: "Invalid chat message data" };
  }
  const { id, status, actions } = parsed.data;
  const messages = parsed.data.messages as ChatUIMessage[];
  const data: Prisma.ChatSessionUpdateInput = {
    status,
    messages,
    lastMessageAt: getLastMessageAt(messages),
  };

  if (actions) {
    const chat = await getChatSession({ id, userId });
    if (!chat || chat.isArchived) {
      console.error(
        `[handleUpdateChatMessage] Chat not found or archived: ${id}`
      );
      return { success: false, message: "Chat not found or archived" };
    }

    data.actions = { ...chat.actions, ...actions };
  }

  try {
    await updateChatSession({ id, userId, data });
  } catch (error) {
    console.error("[handleUpdateChatMessage] Failed to update", error);
    return { success: false, message: "Failed to save message" };
  }

  revalidatePath(paths.dashboard.home(), "layout");

  return { success: true };
}

export async function handleForkChatSession(params: {
  id: string;
  title: string;
  messages: ChatUIMessage[];
  action: NonNullable<PrismaJson.ChatSessionActions["fork"]>;
}) {
  const user = await getUser();
  if (!user) {
    console.error("[handleForkChatSession] User not authenticated");
    return { success: false, message: "Unauthorized" };
  }

  const parsed = ForkChatSessionSchema.safeParse(params);
  if (!parsed.success) {
    console.error("[handleForkChatSession] Invalid data", parsed.error);
    return { success: false, message: "Invalid fork data" };
  }

  const { id, title, action } = parsed.data;
  const messages = parsed.data.messages as ChatUIMessage[];
  const parent = await getChatSession({
    id: action.parentId,
    userId: user.id,
  });
  if (!parent || parent.isArchived) {
    return { success: false, message: "Chat not available" };
  }

  const data: Prisma.ChatSessionUncheckedCreateInput = {
    id,
    title,
    userId: user.id,
    messages,
    status: "ready",
    lastMessageAt: getLastMessageAt(messages),
    actions: { fork: action },
  };

  try {
    await createChatSession(data);
  } catch (error) {
    console.error("[handleForkChatSession] Failed to create", error);
    return { success: false, message: "Failed to fork chat" };
  }

  revalidatePath(paths.dashboard.home(), "layout");

  return { success: true };
}

export async function handleDeleteChatSession({ id }: { id: string }) {
  const user = await getUser();
  if (!user) {
    console.error("[handleDeleteChatSession] User not authenticated");
    return { success: false, message: "Unauthorized" };
  }

  try {
    await deleteChatSession({ id, userId: user.id });
  } catch (error) {
    console.error("[handleDeleteChatSession] Failed to delete", error);
    return { success: false, message: "Failed to delete chat" };
  }

  revalidatePath(paths.dashboard.home(), "layout");

  return { success: true };
}

export async function handleDeleteAllChatSessions() {
  const user = await getUser();
  if (!user) {
    console.error("[handleDeleteAllChatSessions] User not authenticated");
    return { success: false, message: "Unauthorized" };
  }

  try {
    await deleteAllChatSessions(user.id);
  } catch (error) {
    console.error("[handleDeleteAllChatSessions] Failed", error);
    return { success: false, message: "Failed to delete archived chats" };
  }

  revalidatePath(paths.dashboard.home(), "layout");

  return { success: true };
}

export async function toggleFavoriteChatSession({
  id,
  isFavourite,
}: {
  id: string;
  isFavourite: boolean;
}) {
  const user = await getUser();
  if (!user) {
    console.error("[toggleFavoriteChatSession] User not authenticated");
    return { success: false, message: "Unauthorized" };
  }

  try {
    await updateChatSession({
      id,
      userId: user.id,
      data: { isFavourite },
    });
  } catch (error) {
    console.error("[toggleFavoriteChatSession] Failed to update", error);
    return { success: false, message: "Failed to update favorite" };
  }

  revalidatePath(paths.dashboard.home(), "layout");

  return { success: true };
}

export async function toggleArchivedChatSession({
  id,
  isArchived,
}: {
  id: string;
  isArchived: boolean;
}) {
  const user = await getUser();
  if (!user) {
    console.error("[toggleArchivedChatSession] User not authenticated");
    return { success: false, message: "Unauthorized" };
  }

  try {
    await updateChatSession({
      id,
      userId: user.id,
      data: {
        isArchived,
        archivedAt: isArchived ? new Date() : null,
      },
    });
  } catch (error) {
    console.error("[toggleArchivedChatSession] Failed to update", error);
    return { success: false, message: "Failed to update archive" };
  }

  revalidatePath(paths.dashboard.home(), "layout");

  return { success: true };
}
