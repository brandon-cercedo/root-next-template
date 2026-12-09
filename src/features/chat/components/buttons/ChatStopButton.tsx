import { LucideSquare } from "lucide-react";

type ChatStopButtonProps = {
  disabled?: boolean;
  onClick: () => void;
};

export default function ChatStopButton({
  disabled = false,
  onClick,
}: ChatStopButtonProps) {
  return (
    <button
      type="button"
      aria-label="Stop response"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-8 flex-none items-center justify-center rounded-lg border border-transparent bg-gray-900 text-white hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 disabled:pointer-events-none disabled:opacity-50 dark:bg-white dark:text-neutral-800 dark:hover:bg-neutral-100 dark:focus-visible:outline-white"
    >
      <LucideSquare className="size-3.5 fill-current" />
    </button>
  );
}
