"use client";

import moment from "moment";

import Tooltip from "@/components/ui/Tooltip";
import { getRetryMessages, getValidRetryAction } from "@/features/chat/utils";
import { humanizeDate } from "@/lib/utils/date";

import type { ChatUIMessage, ResendActionType } from "@/types/chat";

type MessageActionInfo = {
  text: string;
  className: string;
};

const MESSAGE_ACTION = {
  edit: { text: "Edited", className: "self-end" },
  retry: { text: "Retried", className: "self-start" },
} as const satisfies Record<ResendActionType, MessageActionInfo>;

type MessageAction = {
  type: ResendActionType;
  timestamp: string;
};

function getMessageAction({
  message,
  messages,
  chatActions,
}: MessageActionAtProps): MessageAction | undefined {
  // Handle edit action
  const edit = chatActions?.edit;
  if (edit?.lastMessageId === message.id) {
    return { type: "edit", timestamp: edit.timestamp };
  }

  // Handle retry action
  const retryMessages = getRetryMessages({ messages, messageId: message.id });
  const retry = getValidRetryAction({
    actions: chatActions,
    userMessage: retryMessages?.userMessage,
  });
  if (retry) {
    return { type: "retry", timestamp: retry.timestamp };
  }
}

type MessageActionAtProps = {
  message: ChatUIMessage;
  messages: ChatUIMessage[];
  chatActions?: PrismaJson.ChatSessionActions | null;
};

export default function MessageActionAt(props: MessageActionAtProps) {
  const action = getMessageAction(props);
  if (!action) {
    return null;
  }

  const { text, className } = MESSAGE_ACTION[action.type];
  const fullTimestamp = moment(action.timestamp).format("MMM D, YYYY h:mm A");

  return (
    <Tooltip content={fullTimestamp} containerClassName={className}>
      <span className="text-xs text-gray-500 select-none dark:text-neutral-400">
        {`${text} here · ${humanizeDate(action.timestamp, "xs")}`}
      </span>
    </Tooltip>
  );
}
