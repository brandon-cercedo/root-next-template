"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { v7 as uuidv7 } from "uuid";

import Alert from "@/components/ui/Alert";
import ScrollableContainer from "@/components/ui/ScrollableContainer";
import {
  handleCreateChatSession,
  handleUpdateChatMessage,
} from "@/features/chat/actions";
import { useAgent } from "@/features/chat/hooks/use-agent";
import {
  useChatSession,
  type ChatVariant,
} from "@/features/chat/hooks/use-chat-session";
import { useMessageActions } from "@/features/chat/hooks/use-message-actions";
import {
  composeUserMessage,
  getChatTitle,
  isTargetDraft,
} from "@/features/chat/utils";
import GreetingMessage from "@/features/home/components/GreetingMessage";
import { useFlag } from "@/hooks/use-flag";
import { paths } from "@/lib/config/paths";
import { mergeClsx } from "@/lib/utils/styles";
import { ChatSession, User } from "@/prisma/types/generated/browser";

import ChatCreatedAt from "./ChatCreatedAt";
import ChatIconMessage from "./ChatIconMessage";
import ChatInput from "./ChatInput";
import ChatMessages from "./ChatMessages";
import { SuggestedPromptsDynamic } from "./SuggestedPrompts";

type VariantStyles = {
  content?: string;
  greeting?: string;
  inputMotion: string;
  inputContainer?: string;
};

const VARIANT_STYLES: Record<ChatVariant, VariantStyles> = {
  page: {
    inputMotion: "bottom-4",
  },
  sidebar: {
    content: "px-3",
    greeting: "min-h-12 p-3 text-2xl",
    inputMotion: "bottom-0",
    inputContainer: "shadow-none focus-within:shadow-none",
  },
};

type ChatSectionProps = {
  user: User;
  chat?: ChatSession;
  variant?: ChatVariant;
  className?: string;
  onCreate?: (id: string) => void;
};

/**
 * @constant chatId - The saved chat this section shows (`chat?.id`).
 * - `undefined` when it is a new chat.
 * - Use it for "which chat is open?" checks, such as matching a draft.
 * @constant id - Always set.
 * - A generated uuid for a new chat; or `chatId` if saved.
 * - Use it to save and stream.
 */
export default function ChatSection({
  user,
  chat,
  variant = "page",
  className,
  onCreate,
}: ChatSectionProps) {
  const chatId = chat?.id;
  const isArchived = Boolean(chat?.isArchived);

  const router = useRouter();
  const { values } = useFlag();
  const { draft, setDraft } = useChatSession();
  const [id, setId] = useState(() => chatId ?? uuidv7());
  const [isCreated, setIsCreated] = useState(() => Boolean(chatId));
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!chatId) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setId(chatId);
    setIsCreated(true);
  }, [chatId]);

  const {
    messages,
    sendMessage,
    setMessages,
    status,
    stop,
    error: agentError,
  } = useAgent({
    id: id,
    initialMessages: chat?.messages,
  });
  const actions = useMessageActions({
    chatId: id,
    messages,
    variant,
    setMessages,
    sendMessage,
  });

  const isNew = !isCreated;
  const isEditing = !!actions.editingId;
  const isValidDraft = isTargetDraft({ draft, chatId, variant });
  const error = saveError ?? actions.error ?? agentError?.message;
  const styles = VARIANT_STYLES[variant];

  const isClientDebug = Boolean(values?.["client-debug"]);
  if (isClientDebug) {
    console.log("🌵 [ChatSection]", {
      id,
      isCreated,
      messages,
      status,
      error,
    });
  }

  async function handleSend(text: string) {
    const message = composeUserMessage(text);
    const save = async () => {
      if (isCreated) {
        return handleUpdateChatMessage({
          id,
          status: "submitted",
          messages: [...messages, message],
        });
      }

      return handleCreateChatSession({
        id,
        title: getChatTitle(text),
        message,
      });
    };

    setSaveError(null);
    setIsLoading(true);
    try {
      const result = await save();
      if (!result.success) {
        throw new Error(result.message);
      }
    } catch (error) {
      if (isClientDebug) {
        console.error("🌵 [ChatSection] save error", {
          error,
          isCreated,
        });
      }
      setSaveError("Failed to save chat. Please try again.");
      throw new Error("Failed to save chat message");
    } finally {
      setIsLoading(false);
    }

    if (isCreated) {
      void sendMessage(message);
      return;
    }

    setIsCreated(true);
    if (onCreate) {
      onCreate(id);
      await sendMessage(message);
    } else {
      router.push(paths.dashboard.chat(id));
      await sendMessage(message);
    }
  }

  return (
    <ScrollableContainer.section
      containerClassName="[&::-webkit-scrollbar]:w-0"
      className="items-center"
      buttonClassName="bottom-32.5"
    >
      <div
        className={mergeClsx(
          "relative flex w-full flex-1 flex-col gap-4",
          { "justify-center": isNew },
          styles.content,
          className
        )}
      >
        <div
          className={mergeClsx("flex flex-col gap-4", {
            "flex-1 pt-4 pb-10 sm:pb-20": !isNew,
          })}
        >
          {isNew && (
            <GreetingMessage user={user} className={styles.greeting} />
          )}

          <ChatCreatedAt chat={chat} variant={variant} />

          <ChatMessages
            messages={messages}
            status={status}
            actions={actions}
            chatActions={chat?.actions}
            isArchived={isArchived}
            variant={variant}
          />

          <ChatIconMessage chat={chat} liveStatus={status} />

          {error && <Alert type="danger" variant="soft" message={error} />}
        </div>

        <motion.div
          layout
          transition={{
            type: "spring",
            stiffness: 380,
            damping: 32,
          }}
          className={mergeClsx(
            "sticky z-10 w-full",
            {
              "flex flex-col gap-3": isNew,
            },
            styles.inputMotion
          )}
        >
          <ChatInput
            status={status}
            draft={isValidDraft ? draft : undefined}
            onDraft={() => setDraft(undefined)}
            disabled={
              isLoading || isArchived || actions.isLoading || isEditing
            }
            containerClassName={styles.inputContainer}
            onSend={handleSend}
            onStop={stop}
          />
          {isNew && (
            <div className="flex items-center gap-3">
              <SuggestedPromptsDynamic
                disabled={isLoading}
                onSelect={handleSend}
              />
            </div>
          )}
        </motion.div>
      </div>
    </ScrollableContainer.section>
  );
}
