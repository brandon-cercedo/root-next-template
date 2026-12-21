"use client";

import { type ChatStatus } from "ai";
import clsx from "clsx";
import { Fragment } from "react/jsx-runtime";

import { type PetKind } from "@/components/pet/config";
import Pet from "@/components/pet/Pet";
import ClampedContainer from "@/components/ui/ClampedContainer";
import {
  ShowPetInput,
  ShowPetInputSchema,
} from "@/features/chat/schema/tools";
import { getMessagePetParts, getMessageText } from "@/features/chat/utils";
import { useFlag } from "@/hooks/use-flag";
import { isChatWorking } from "@/lib/utils/db/chat";

import LoadingMessage from "./LoadingMessage";
import MessageMarkdown from "./markdown/MessageMarkdown";
import MessageActionAt from "./message-actions/MessageActionAt";
import MessageActions from "./message-actions/MessageActions";
import MessageEditor from "./MessageEditor";

import type { ChatVariant } from "@/features/chat/hooks/use-chat-session";
import type { MessageActionsType } from "@/features/chat/hooks/use-message-actions";
import type { ChatUIMessage } from "@/types/chat";

function MessageSteps({ message }: { message: ChatUIMessage }) {
  const nonTextParts = message.parts.filter((part) => part.type !== "text");
  if (nonTextParts.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-neutral-700 dark:bg-neutral-900">
      <div className="text-xs font-medium text-gray-500 dark:text-neutral-500">
        Steps
      </div>
      <pre className="overflow-x-auto text-xs text-gray-700 dark:text-neutral-300">
        {JSON.stringify(nonTextParts, null, 2)}
      </pre>
    </div>
  );
}

type MessagePetsProps = {
  message: ChatUIMessage;
  isDebug: boolean;
};

function MessagePets({ message, isDebug }: MessagePetsProps) {
  const parts = getMessagePetParts(message);

  const pets: (ShowPetInput & { id: string })[] = parts.flatMap((part) => {
    // Chats before RNT-108 have `pet` as the kind until the backfill (RNT-124).
    const { pet, ...input } = (part.input ?? {}) as ShowPetInput & {
      pet?: PetKind;
    };
    const parsed = ShowPetInputSchema.safeParse({ kind: pet, ...input });
    if (parsed.success) {
      return [{ id: part.toolCallId, ...parsed.data }];
    }
    if (isDebug) {
      console.error(
        `[MessagePets] Invalid showPet input for toolCallId: ${part.toolCallId}`,
        parsed.error
      );
    }
    return [];
  });
  if (pets.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-3">
      {pets.map((pet) => (
        <Pet key={pet.id} kind={pet.kind} style={pet.style} size={pet.size} />
      ))}
    </div>
  );
}

type VariantStyles = {
  editorContainer?: string;
};

const VARIANT_STYLES: Record<ChatVariant, VariantStyles> = {
  page: {},
  sidebar: {
    editorContainer: "shadow-none focus-within:shadow-none",
  },
};

type ChatMessageProps = {
  index: number;
  message: ChatUIMessage;
  messages: ChatUIMessage[];
  status: ChatStatus;
  actions: MessageActionsType;
  chatActions?: PrismaJson.ChatSessionActions | null;
  isArchived: boolean;
  isDebug: boolean;
  isUserMarkdown: boolean;
  variant: ChatVariant;
};

function ChatMessage({
  index,
  message,
  messages,
  status,
  actions,
  chatActions,
  isArchived,
  isDebug,
  isUserMarkdown,
  variant,
}: ChatMessageProps) {
  const text = getMessageText(message);
  const isUser = message.role === "user";
  const isLastAssistantMessage =
    index === messages.length - 1 && message.role === "assistant";
  const isAnimating = isLastAssistantMessage && status === "streaming";
  const isReplying = isLastAssistantMessage && isChatWorking(status);
  const metadata = message.metadata;
  const isEditing = actions.editingId === message.id;
  const disabled =
    isChatWorking(status) || !!actions.editingId || actions.isLoading;
  const showActions = !isReplying && !isEditing;
  const styles = VARIANT_STYLES[variant];

  return (
    <div
      key={message.id}
      className={clsx("group/message flex w-full flex-col gap-1", {
        "max-w-4/5 items-end self-end": isUser && !isEditing,
      })}
    >
      {isUser && isEditing && (
        <MessageEditor
          text={text}
          disabled={actions.isLoading}
          containerClassName={styles.editorContainer}
          onSend={(value) => actions.edit({ messageId: message.id, value })}
          onCancel={actions.cancelEdit}
        />
      )}

      {isUser && !isEditing && (
        <div className="w-fit space-y-3 rounded-2xl rounded-br-md border border-gray-200 bg-white p-4 py-2.5 text-sm text-gray-800 shadow-xs dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:shadow-none">
          <ClampedContainer className="max-h-24.5">
            {isUserMarkdown ? (
              <MessageMarkdown isAnimating={false}>{text}</MessageMarkdown>
            ) : (
              <div className="whitespace-pre-wrap">{text}</div>
            )}
          </ClampedContainer>
        </div>
      )}

      {!isUser && (
        <div className="w-full space-y-3 text-sm text-gray-800 dark:text-neutral-200">
          <MessagePets message={message} isDebug={isDebug} />
          <MessageMarkdown isAnimating={isAnimating}>{text}</MessageMarkdown>
        </div>
      )}

      {isDebug && message.role === "assistant" && (
        <MessageSteps message={message} />
      )}

      {showActions && (
        <Fragment>
          <MessageActionAt
            message={message}
            messages={messages}
            chatActions={chatActions}
          />

          <MessageActions
            role={message.role}
            text={text}
            metadata={metadata}
            disabled={disabled}
            isArchived={isArchived}
            onFork={() => actions.fork(message.id)}
            onRetry={() => actions.retry(message.id)}
            onEdit={() => actions.setEditingId(message.id)}
          />
        </Fragment>
      )}
    </div>
  );
}

type ChatMessagesProps = {
  messages: ChatUIMessage[];
  status: ChatStatus;
  actions: MessageActionsType;
  chatActions?: PrismaJson.ChatSessionActions | null;
  isArchived: boolean;
  variant: ChatVariant;
};

export default function ChatMessages({
  messages,
  status,
  actions,
  chatActions,
  isArchived,
  variant,
}: ChatMessagesProps) {
  const { values } = useFlag();
  const isDebug = Boolean(values?.["client-debug"]);
  const isUserMarkdown = Boolean(values?.["user-message-markdown"]);

  if (messages.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-5">
      {messages.map((message, index) => (
        <ChatMessage
          key={message.id}
          index={index}
          message={message}
          messages={messages}
          status={status}
          actions={actions}
          chatActions={chatActions}
          isArchived={isArchived}
          isDebug={isDebug}
          isUserMarkdown={isUserMarkdown}
          variant={variant}
        />
      ))}
      <LoadingMessage status={status} />
    </div>
  );
}
