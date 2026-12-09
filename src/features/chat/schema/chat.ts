import { z } from "zod";

import { ChatSessionStatus } from "@/prisma/types/generated/browser";

import type { ChatActionType } from "@/types/chat";

const ChatMessageMetadataSchema = z.object({
  timestamp: z.string(),
  durationMs: z.number().optional(),
});

const UIMessagePartSchema = z
  .object({
    type: z.string(),
  })
  .catchall(z.unknown());

// AI SDK `generateId` makes 16-char ids for user and assistant messages
const MessageIdSchema = z.string().min(16);

// Chat ids are uuid v7, like the `ChatSession.id` default
const ChatIdSchema = z.uuidv7();

const ChatUIMessageSchema = z.object({
  id: MessageIdSchema,
  role: z.enum(["system", "user", "assistant"]),
  parts: z.array(UIMessagePartSchema),
  metadata: ChatMessageMetadataSchema,
});

export const ChatRequestSchema = z.object({
  chatId: ChatIdSchema,
  messages: z.array(ChatUIMessageSchema),
  keyboardCommandIds: z.array(z.string()), // Client registry keys that currently have `run` (allowlisted on server).
});

export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const TITLE_MAX_LENGTH = 60;

export const CreateChatSessionSchema = z.object({
  id: ChatIdSchema,
  title: z.string().trim().min(1).max(TITLE_MAX_LENGTH),
  message: ChatUIMessageSchema,
});

const ChatSessionActionSchema = z.object({
  lastMessageId: MessageIdSchema,
  timestamp: z.string(),
});

const ForkActionSchema = ChatSessionActionSchema.extend({
  parentId: ChatIdSchema,
});

const ChatSessionActionsSchema = z.object({
  fork: ForkActionSchema.optional(),
  edit: ChatSessionActionSchema.optional(),
  retry: ChatSessionActionSchema.optional(),
} satisfies Record<
  ChatActionType,
  z.ZodType
>) satisfies z.ZodType<PrismaJson.ChatSessionActions>;

export const ForkChatSessionSchema = z
  .object({
    id: ChatIdSchema,
    title: z.string().trim().min(1).max(TITLE_MAX_LENGTH),
    messages: z.array(ChatUIMessageSchema).min(1),
    action: ForkActionSchema,
  })
  .refine(
    ({ messages, action }) => messages.at(-1)?.id === action.lastMessageId,
    { message: "lastMessageId must be the last message" }
  );

export const UpdateChatMessageSchema = z.object({
  id: ChatIdSchema,
  status: z.enum(ChatSessionStatus),
  messages: z.array(ChatUIMessageSchema),
  actions: ChatSessionActionsSchema.optional(),
});
