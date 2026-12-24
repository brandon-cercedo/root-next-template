"use client";

import { useEffect, useRef, useState } from "react";

import KbdList from "@/components/keyboard/Kbd";
import TextareaAutoHeight from "@/components/ui/forms/TextareaAutoHeight";
import { useConfirmationModal } from "@/hooks/use-confirmation-modal";
import { mergeClsx } from "@/lib/utils/styles";

import ChatSendButton from "./buttons/ChatSendButton";

function shouldSendText({
  text,
  disabled,
}: {
  text: string;
  disabled: boolean;
}) {
  return text.trim().length > 0 && !disabled;
}

function EscapeKbd() {
  return (
    <div className="flex items-center gap-1">
      <KbdList
        keys={["Esc"]}
        size="xs"
        className="text-gray-500 dark:text-neutral-400"
      />
      <span className="sr-only">Press Escape</span>
      <span className="text-[11px] text-nowrap text-gray-500 select-none dark:text-neutral-400">
        to cancel
      </span>
    </div>
  );
}

type MessageEditorProps = {
  text: string;
  disabled?: boolean;
  containerClassName?: string;
  onSend: (text: string) => void;
  onCancel: () => void;
};

export default function MessageEditor({
  text,
  disabled = false,
  containerClassName,
  onSend,
  onCancel,
}: MessageEditorProps) {
  const { isOpen: isConfirming } = useConfirmationModal();
  const [input, setInput] = useState(text);
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const shouldSend = shouldSendText({ text: input, disabled });

  // Attach pointer listener to ensure switching tabs must not cancel the edit.
  useEffect(() => {
    if (isConfirming) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const isInside = formRef.current?.contains(event.target as Node);
      if (isInside) {
        return;
      }
      onCancel();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isConfirming, onCancel]);

  const send = (value: string) => {
    const shouldSend = shouldSendText({ text: value, disabled });
    if (!shouldSend) {
      return;
    }

    // Focus the input so Preline returns focus here when the dialog closes
    textareaRef.current?.focus();

    onSend(value);
  };

  const handleSend = () => send(input);

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const textarea = event.target;
    setInput(textarea.value);
  };

  const handleFocus = (event: React.FocusEvent<HTMLTextAreaElement>) => {
    const end = event.currentTarget.value.length;
    event.currentTarget.setSelectionRange(end, end);
  };

  return (
    <form
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        handleSend();
      }}
      className={mergeClsx(
        "flex w-full flex-col gap-2 rounded-2xl border border-blue-600 bg-white p-2 shadow-lg ring-3 ring-blue-600/15 transition-all focus-within:shadow-xl dark:border-blue-500 dark:bg-neutral-900 dark:shadow-none dark:ring-blue-500/20",
        containerClassName
      )}
    >
      <TextareaAutoHeight
        ref={textareaRef}
        autoFocus={true}
        value={input}
        rows={1}
        disabled={disabled}
        placeholder="Rewrite message to get a new reply…"
        onChange={handleChange}
        onFocus={handleFocus}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onCancel();
            return;
          }

          if (event.key !== "Enter" || event.shiftKey) {
            return;
          }

          event.preventDefault();
          handleSend();
        }}
        className="max-h-106 min-h-8 w-full min-w-0 resize-none border-0 bg-transparent p-2 py-1.25 text-sm text-gray-800 caret-gray-800 placeholder:text-gray-400 focus:border-transparent focus:ring-0 focus:outline-hidden disabled:pointer-events-none disabled:opacity-50 dark:bg-transparent dark:text-neutral-200 dark:caret-neutral-200 dark:placeholder:text-neutral-500"
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 self-end">
          <EscapeKbd />
        </div>
        <div className="flex items-center gap-2">
          <ChatSendButton label="Resend message" disabled={!shouldSend} />
        </div>
      </div>
    </form>
  );
}
