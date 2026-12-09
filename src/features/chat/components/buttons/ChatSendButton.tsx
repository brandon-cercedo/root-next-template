import { LucideArrowUp } from "lucide-react";

import { mergeClsx } from "@/lib/utils/styles";

type ChatSendButtonProps = {
  label?: string;
  disabled?: boolean;
  className?: string;
};

export default function ChatSendButton({
  label = "Send message",
  disabled = false,
  className,
}: ChatSendButtonProps) {
  return (
    <button
      type="submit"
      aria-label={label}
      disabled={disabled}
      className={mergeClsx(
        "inline-flex size-8 flex-none items-center justify-center rounded-lg border border-transparent bg-gray-900 text-white hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 disabled:pointer-events-none disabled:border-gray-200 disabled:bg-white disabled:text-gray-800 disabled:opacity-50 dark:bg-white dark:text-neutral-800 dark:hover:bg-neutral-100 dark:focus-visible:outline-white dark:disabled:border-neutral-700 dark:disabled:bg-neutral-800 dark:disabled:text-white",
        className
      )}
    >
      <LucideArrowUp className="size-4" />
    </button>
  );
}
