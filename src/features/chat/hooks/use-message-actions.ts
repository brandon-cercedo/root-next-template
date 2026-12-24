/* eslint-disable max-lines */
"use client";

import { useCallback, useEffect, useState } from "react";
import { v7 as uuidv7 } from "uuid";

import {
  handleForkChatSession,
  handleUpdateChatMessage,
} from "@/features/chat/actions";
import { useChatSession } from "@/features/chat/hooks/use-chat-session";
import { useChatSessions } from "@/features/chat/hooks/use-chat-sessions";
import {
  composeUserMessage,
  getForkTitle,
  getMessageText,
  getRetryMessages,
  isMessageResent,
} from "@/features/chat/utils";
import {
  useConfirmationModal,
  type ConfirmationOptions,
} from "@/hooks/use-confirmation-modal";
import { useFlag } from "@/hooks/use-flag";

import type { ChatVariant } from "@/features/chat/hooks/use-chat-session";
import type { ChatUIMessage, ResendActionType } from "@/types/chat";

export type MessageActionsType = ReturnType<typeof useMessageActions>;

type ForkChat = {
  id: string;
  text?: string;
};

export type UseMessageActionsParams = {
  chatId: string;
  messages: ChatUIMessage[];
  variant: ChatVariant;
  setMessages: (messages: ChatUIMessage[]) => void;
  sendMessage: () => Promise<void>;
};

export function useMessageActions({
  chatId,
  messages,
  variant,
  setMessages,
  sendMessage,
}: UseMessageActionsParams) {
  const { values } = useFlag();
  const { getChat } = useChatSessions();
  const { openChat } = useChatSession();
  const { openConfirmation } = useConfirmationModal();
  const [editingId, setEditingId] = useState<string>();
  const [forkChat, setForkChat] = useState<ForkChat>();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLoading = isSaving || forkChat != null;
  const isClientDebug = Boolean(values?.["client-debug"]);

  const cancelEdit = useCallback(() => setEditingId(undefined), []);

  /**
   * Open a fork once the revalidated `user.chatSessions` includes it.
   * - The fork's server action returns before the chat list get refreshed.
   * - If the side panel reads the chat right then: opening early mounts an
   *   empty chat.
   */
  useEffect(() => {
    if (!forkChat) {
      return;
    }

    const isCreated = Boolean(getChat(forkChat.id));
    if (!isCreated) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- open once
    setForkChat(undefined);
    openChat({ id: forkChat.id, variant, text: forkChat.text });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forkChat, variant, getChat]);

  /**
   * Save the trimmed messages and ask for a new reply to the last user
   * message.
   *
   * @note Update ChatSession with the trimmed messages and the action first
   * to ensure the route reads the same action on every request.
   */
  const resend = async ({
    messages,
    type,
    lastMessageId,
  }: {
    messages: ChatUIMessage[];
    type: ResendActionType;
    lastMessageId: string;
  }) => {
    setError(null);
    setIsSaving(true);

    try {
      const result = await handleUpdateChatMessage({
        id: chatId,
        status: "submitted",
        messages,
        actions: {
          [type]: { lastMessageId, timestamp: new Date().toISOString() },
        },
      });
      if (!result.success) {
        throw new Error(result.message);
      }
    } catch (error) {
      if (isClientDebug) {
        console.error("🌵 [useMessageActions] update error", {
          error,
        });
      }
      setError("Failed to save chat. Please try again.");
      return false;
    } finally {
      setIsSaving(false);
    }

    setMessages(messages);
    void sendMessage();
    return true;
  };

  /**
   * Ask for confirmation before the first edit and the first retry in a chat.
   * Later ones of the same type run right away.
   */
  const confirmResend = async (
    type: ResendActionType,
    options: ConfirmationOptions
  ) => {
    const isResent = isMessageResent(getChat(chatId)?.actions, type);
    if (isResent) {
      await options.confirmButton?.handler?.();
      return;
    }

    await openConfirmation({
      closeButton: { label: "Cancel" },
      ...options,
    });
  };

  /**
   * Edit a user message.
   *
   * It replaces its text, drop the messages after it and resend it.
   */
  const edit = async ({
    messageId,
    value,
  }: {
    messageId: string;
    value: string;
  }) => {
    const index = messages.findIndex((message) => message.id === messageId);
    if (index === -1) {
      setEditingId(undefined);
      return;
    }

    const userMessage = messages[index];
    if (userMessage.role !== "user") {
      setEditingId(undefined);
      return;
    }

    const text = value.trim();
    if (!text) {
      return;
    }

    const shouldEdit = text !== getMessageText(userMessage);
    if (!shouldEdit) {
      setEditingId(undefined);
      return;
    }

    const handleResend = async () => {
      const trimmedMessages = messages.slice(0, index);
      const message = { ...composeUserMessage(text), id: messageId }; // Compose after confirming, so "Worked for" excludes time in the dialog
      const isDone = await resend({
        messages: [...trimmedMessages, message],
        type: "edit",
        lastMessageId: messageId,
      });

      // On failure the editor stays open, so the rewrite isn't lost
      if (isDone) {
        setEditingId(undefined);
      }
    };

    await confirmResend("edit", {
      title: "Resend this message?",
      message:
        "This will permanently delete all messages after this one. You can't undo this.",
      confirmButton: { label: "Delete and resend", handler: handleResend },
    });
  };

  /**
   * Retry an assistant message.
   *
   * It drops it and the messages after it, then ask for a new reply to the
   * user message before it.
   */
  const retry = async (messageId: string) => {
    const retryMessages = getRetryMessages({ messages, messageId });
    if (!retryMessages) {
      return;
    }

    const handleResend = async () => {
      const { index, userMessage } = retryMessages;
      const trimmedMessages = messages.slice(0, index);
      await resend({
        messages: trimmedMessages,
        type: "retry",
        lastMessageId: userMessage.id,
      });
    };

    await confirmResend("retry", {
      title: "Retry this reply?",
      message:
        "This will permanently delete this reply and all messages after it. You can't undo this.",
      confirmButton: { label: "Delete and retry", handler: handleResend },
    });
  };

  /**
   * Fork a new chat from a user or assistant message, with the messages
   * the user sees.
   *
   * - Assistant: copy the messages up to and including it.
   * - User: copy the messages before it and prefill its text as a draft.
   */
  const fork = async (messageId: string) => {
    const index = messages.findIndex((message) => message.id === messageId);
    if (index === -1) {
      return;
    }

    const message = messages[index];
    let trimmedMessages = messages.slice(0, index + 1);
    let text: string | undefined;

    if (message.role === "user") {
      trimmedMessages = messages.slice(0, index);
      text = getMessageText(message);
    }

    // First user message: nothing to copy, so open a new chat with the draft
    if (trimmedMessages.length === 0) {
      openChat({ variant, text });
      return;
    }

    setError(null);
    setIsSaving(true);

    const id = uuidv7();
    try {
      const parent = getChat(chatId);
      if (!parent) {
        throw new Error("Parent chat not found");
      }

      const lastMessageId = trimmedMessages[trimmedMessages.length - 1].id;
      const result = await handleForkChatSession({
        id,
        title: getForkTitle(parent.title),
        messages: trimmedMessages,
        action: {
          parentId: chatId,
          lastMessageId,
          timestamp: new Date().toISOString(),
        },
      });
      if (!result.success) {
        throw new Error(result.message);
      }
    } catch (error) {
      if (isClientDebug) {
        console.error("🌵 [useMessageActions] fork error", {
          error,
        });
      }
      setError("Failed to fork chat. Please try again.");
      return;
    } finally {
      setIsSaving(false);
    }

    setForkChat({ id, text });
  };

  return {
    editingId,
    isLoading,
    error,
    setEditingId,
    cancelEdit,
    edit,
    retry,
    fork,
  };
}
