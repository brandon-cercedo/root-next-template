import { type ChatStatus } from "ai";
import { useEffect, useRef, useState } from "react";

import TextareaAutoHeight from "@/components/ui/forms/TextareaAutoHeight";
import { type ChatDraft } from "@/features/chat/hooks/use-chat-session";
import { useRun } from "@/hooks/use-run";
import { isChatWorking } from "@/lib/utils/db/chat";
import { mergeClsx } from "@/lib/utils/styles";

import ChatSendButton from "./buttons/ChatSendButton";
import ChatStopButton from "./buttons/ChatStopButton";

/**
 * @param textarea - The textarea element to check.
 * @param isExpanded - The current expanded state.
 * - It keeps the input expanded until it is cleared.
 * - Re-measuring alone would flip between row and column on every change.
 */
function getIsExpanded(textarea: HTMLTextAreaElement, isExpanded: boolean) {
  if (textarea.value.length === 0) {
    return false;
  }

  if (isExpanded) {
    return true;
  }

  const style = getComputedStyle(textarea);
  const height =
    parseFloat(style.lineHeight) +
    parseFloat(style.paddingTop) +
    parseFloat(style.paddingBottom);
  const minHeight = parseFloat(style.minHeight);
  const singleLineHeight = Math.max(minHeight, height);

  return textarea.scrollHeight > singleLineHeight;
}

function shouldSendText({
  text,
  isWorking,
  disabled,
}: {
  text: string;
  isWorking: boolean;
  disabled: boolean;
}) {
  return text.trim().length > 0 && !isWorking && !disabled;
}

type ChatInputProps = {
  draft?: ChatDraft;
  status: ChatStatus;
  disabled?: boolean;
  className?: string;
  containerClassName?: string;
  onDraft?: () => void;
  onSend: (text: string) => void | Promise<void>;
  onStop: () => void;
};

/**
 * @note To only prefill the input, use `draft` in `prefill` mode instead of a
 * `defaultValue` prop:
 * - It could reach an already mounted input without a remount, so the chat's UI
 *   state is kept (e.g. an open sidebar chat).
 */
export default function ChatInput({
  draft,
  status,
  disabled = false,
  className,
  containerClassName,
  onDraft,
  onSend,
  onStop,
}: ChatInputProps) {
  const [input, setInput] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isWorking = isChatWorking(status);
  const shouldSend = shouldSendText({ text: input, isWorking, disabled });

  // Watch wraps caused by the input narrowing rather than by typing.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }

    const update = () => {
      setIsExpanded((prev) => getIsExpanded(textarea, prev));
    };

    const observer = new ResizeObserver(update);
    observer.observe(textarea);

    return () => observer.disconnect();
  }, []);

  const send = async (value: string) => {
    const shouldSend = shouldSendText({ text: value, isWorking, disabled });
    if (!shouldSend) {
      return;
    }

    const text = value.trim();
    const prevIsExpanded = isExpanded;

    setInput("");
    setIsExpanded(false);
    try {
      await onSend(text);
    } catch {
      setInput(text);
      setIsExpanded(prevIsExpanded);
    }
  };

  const handleDraft = (draft: ChatDraft) => {
    onDraft?.();

    if (["prefill", "send"].includes(draft.mode)) {
      setInput(draft.text);
    }
    if (draft.mode === "send") {
      void send(draft.text);
    }
  };

  const handleSend = () => send(input);

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const textarea = event.target;
    setInput(textarea.value);
    setIsExpanded((prev) => getIsExpanded(textarea, prev));
  };

  useRun(draft, handleDraft);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        handleSend();
      }}
      className={mergeClsx(
        "flex w-full gap-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-lg transition-all focus-within:border-gray-300 focus-within:shadow-xl dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-none dark:focus-within:border-neutral-600",
        {
          "flex-col": isExpanded,
          "flex-row items-center": !isExpanded,
        },
        containerClassName
      )}
    >
      <TextareaAutoHeight
        ref={textareaRef}
        value={input}
        rows={1}
        disabled={disabled}
        placeholder="Ask about code, your profile, or a UI action…"
        onChange={handleChange}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey) {
            return;
          }

          event.preventDefault();
          handleSend();
        }}
        className={mergeClsx(
          "max-h-106 min-h-8 w-full min-w-0 resize-none border-0 bg-transparent p-2 py-1.25 text-sm text-gray-800 caret-gray-800 placeholder:text-gray-400 focus:border-transparent focus:ring-0 focus:outline-hidden disabled:pointer-events-none disabled:opacity-50 dark:bg-transparent dark:text-neutral-200 dark:caret-neutral-200 dark:placeholder:text-neutral-500",
          {
            "flex-1": !isExpanded,
          },
          className
        )}
      />

      <div className="flex items-center gap-2">
        <div className="ms-auto flex items-center gap-2">
          {isWorking ? (
            <ChatStopButton disabled={disabled} onClick={onStop} />
          ) : (
            <ChatSendButton disabled={!shouldSend} />
          )}
        </div>
      </div>
    </form>
  );
}
