import { generateId, isToolUIPart, type ChatStatus, type UIMessage } from "ai";
import { truncate } from "lodash";
import moment from "moment";

import { TITLE_MAX_LENGTH } from "@/features/chat/schema/chat";
import { isChatWorking } from "@/lib/utils/db/chat";

import type {
  ChatDraft,
  ChatVariant,
} from "@/features/chat/hooks/use-chat-session";
import type { ChatSession } from "@/prisma/types/generated/browser";
import type { ChatUIMessage, ResendActionType } from "@/types/chat";

export function composeUserMessage(text: string) {
  const timestamp = new Date().toISOString();
  const message: ChatUIMessage = {
    id: generateId(),
    role: "user",
    parts: [{ type: "text", text }],
    metadata: { timestamp },
  };
  return message;
}

export function getLastMessageAt(messages: ChatUIMessage[]) {
  const message = messages.at(-1);
  const timestamp = message?.metadata?.timestamp;
  return timestamp ? new Date(timestamp) : new Date();
}

export function getMessageText(message: UIMessage) {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}

export function getMessagePetParts(message: UIMessage) {
  return message.parts.filter(isToolUIPart).filter((part) => {
    return (
      part.type === "tool-showPet" &&
      ["input-available", "output-available"].includes(part.state)
    );
  });
}

export function getChatTitle(text: string) {
  const [line = ""] = text.split("\n");
  const cleanedLine = line.replace(/\s+/g, " ").trim();

  return truncate(cleanedLine, {
    length: TITLE_MAX_LENGTH,
    omission: "",
    separator: " ",
  });
}

/**
 * Check if a message was already edited or retried in this chat.
 */
export function isMessageResent(
  actions: PrismaJson.ChatSessionActions | null | undefined,
  type: ResendActionType
) {
  return Boolean(actions?.[type]);
}

const FORK_SUFFIX = " (fork)";

export function getForkTitle(title: string) {
  const trimmedTitle = truncate(title, {
    length: TITLE_MAX_LENGTH - FORK_SUFFIX.length,
    omission: "",
    separator: " ",
  });
  return `${trimmedTitle.trimEnd()}${FORK_SUFFIX}`;
}

/**
 * Return the assistant message and the user message right before it.
 *
 * @param messageId - The id of an assistant message.
 */
export function getRetryMessages({
  messages,
  messageId,
}: {
  messages: ChatUIMessage[];
  messageId: string;
}) {
  const index = messages.findIndex((message) => message.id === messageId);
  const assistantMessage = messages[index];
  const userMessage = messages[index - 1];
  if (assistantMessage?.role !== "assistant" || userMessage?.role !== "user") {
    return undefined;
  }

  return { index, userMessage, assistantMessage };
}

/**
 * Return the retry action only if it was made on this user message and
 * after its latest edit.
 *
 * @note An edit replaces every message after it, so a retry made before the
 * edit no longer applies and must not show.
 */
export function getValidRetryAction({
  actions,
  userMessage,
}: {
  actions?: PrismaJson.ChatSessionActions | null;
  userMessage?: ChatUIMessage;
}) {
  const action = actions?.retry;
  const inputAt = userMessage?.metadata?.timestamp;
  if (!action || !inputAt || action.lastMessageId !== userMessage.id) {
    return undefined;
  }

  const isValid = moment(action.timestamp).diff(inputAt) >= 0;
  return isValid ? action : undefined;
}

type ChatCounts = {
  userCount: number;
  assistantCount: number;
  totalDurationMs: number;
  durationsMs: number[];
};

export function getChatStats(chat: { messages: ChatUIMessage[] }) {
  const counts = chat.messages.reduce<ChatCounts>(
    (counts, message) => {
      if (message.role === "user") {
        return { ...counts, userCount: counts.userCount + 1 };
      }

      if (message.role !== "assistant") {
        return counts;
      }

      const durationMs = message.metadata?.durationMs ?? 0;

      return {
        ...counts,
        assistantCount: counts.assistantCount + 1,
        totalDurationMs: counts.totalDurationMs + durationMs,
        durationsMs: [...counts.durationsMs, durationMs],
      };
    },
    { userCount: 0, assistantCount: 0, totalDurationMs: 0, durationsMs: [] }
  );

  const hasReplies = counts.assistantCount > 0;
  const stats = {
    ...counts,
    averageDurationMs: hasReplies
      ? Math.round(counts.totalDurationMs / counts.assistantCount)
      : 0,
    fastestDurationMs: hasReplies ? Math.min(...counts.durationsMs) : 0,
    slowestDurationMs: hasReplies ? Math.max(...counts.durationsMs) : 0,
  };

  return stats;
}

export function filterArchivedChatSessions(chats: ChatSession[]) {
  return chats.filter((chat) => !chat.isArchived);
}

export type ChatIconStatus =
  | "new"
  | "archived"
  | "working"
  | "error"
  | "aborted"
  | "unread"
  | "ready";

/**
 * @note `isSessionStatus`: check if status is taken from session or live chat.
 * - The SDK has no `aborted` status.
 * - A fresh instance starts as `ready`, so an idle live chat should prioritize
 *   the session status: `error` or `aborted`.
 */
export function getChatIconStatus({
  chat,
  liveStatus,
  isRead = true,
}: {
  chat?: Pick<ChatSession, "isArchived" | "status">;
  liveStatus?: ChatStatus;
  isRead?: boolean;
}): ChatIconStatus {
  if (!chat) {
    return "new";
  }

  if (chat.isArchived) {
    return "archived";
  }

  const isSessionStatus =
    !liveStatus ||
    (liveStatus === "ready" && ["error", "aborted"].includes(chat.status));
  const status = isSessionStatus ? chat.status : liveStatus;

  if (isChatWorking(status)) {
    return "working";
  }

  if (status === "ready" && !isRead) {
    return "unread";
  }

  return status;
}

/**
 * @param chatId - The saved chat's id (`chat?.id`), not a generated one.
 * - `string`: a saved chat; it matches a draft with the same `id`.
 * - `undefined`: a new, unsaved chat; it matches a draft without `id`.
 */
export function isTargetDraft({
  draft,
  chatId,
  variant,
}: {
  draft?: ChatDraft;
  chatId?: string;
  variant: ChatVariant;
}) {
  return draft?.variant === variant && draft.id === chatId;
}
