"use client";

import { UIMessage } from "ai";
import clsx from "clsx";

import Clipboard from "@/components/ui/Clipboard";

import { ACTION_BUTTONS } from "./config";
import MessageAction from "./MessageAction";
import MessageTimestampTooltip from "./MessageTimestampTooltip";

import type { ChatMessageMetadata } from "@/types/chat";

type MessageActionsProps = {
  role: UIMessage["role"];
  text: string;
  metadata?: ChatMessageMetadata;
  disabled?: boolean;
  isArchived?: boolean;
  onEdit?: () => void;
  onRetry?: () => void;
  onFork?: () => void;
};

export default function MessageActions({
  role,
  text,
  metadata,
  disabled,
  isArchived = false,
  onEdit,
  onRetry,
  onFork,
}: MessageActionsProps) {
  const { fork, retry, edit } = ACTION_BUTTONS;
  const isUser = role === "user";

  return (
    <div
      className={clsx(
        "flex items-center gap-1 opacity-0 transition-opacity group-hover/message:opacity-100",
        {
          "flex-row-reverse": isUser,
          "flex-row": !isUser,
        }
      )}
    >
      {!isArchived && (
        <MessageAction
          label={fork.label}
          description={fork.description}
          icon={fork.icon}
          role={role}
          disabled={disabled}
          onClick={onFork}
        />
      )}
      {!isArchived && !isUser && (
        <MessageAction
          label={retry.label}
          description={retry.description}
          icon={retry.icon}
          role={role}
          disabled={disabled}
          onClick={onRetry}
        />
      )}
      {!isArchived && isUser && (
        <MessageAction
          label={edit.label}
          description={edit.description}
          icon={edit.icon}
          role={role}
          disabled={disabled}
          onClick={onEdit}
        />
      )}
      <Clipboard
        text={text}
        size="sm"
        disabled={disabled}
        className="border-0 text-gray-500 shadow-none dark:text-neutral-400"
      />
      {metadata && <MessageTimestampTooltip metadata={metadata} role={role} />}
    </div>
  );
}
