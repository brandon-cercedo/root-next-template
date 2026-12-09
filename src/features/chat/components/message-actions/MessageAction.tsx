"use client";

import { UIMessage } from "ai";

import Tooltip from "@/components/ui/Tooltip";

import type { ActionButtonInfo } from "./config";

type MessageActionProps = ActionButtonInfo & {
  role: UIMessage["role"];
  disabled?: boolean;
  onClick?: () => void;
};

export default function MessageAction({
  label,
  description,
  icon,
  role,
  disabled,
  onClick,
}: MessageActionProps) {
  const placement = role === "user" ? "top-right" : "top-left";

  return (
    <Tooltip
      placement={placement}
      content={
        <div className="flex flex-col gap-1">
          <span className="font-medium">{label}</span>
          <span className="text-[11px] text-gray-500 dark:text-neutral-400">
            {description}
          </span>
        </div>
      }
    >
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className="inline-flex size-6 items-center justify-center rounded-lg text-xs text-gray-500 hover:bg-gray-100 focus:bg-gray-100 focus:outline-hidden disabled:pointer-events-none disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:focus:bg-neutral-700"
      >
        {icon}
      </button>
    </Tooltip>
  );
}
