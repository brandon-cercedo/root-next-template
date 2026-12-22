import { LucideMessageCircleOff } from "lucide-react";

import MessageWithImage from "@/components/ui/MessageWithImage";
import { getChatIconStatus, type ChatIconStatus } from "@/features/chat/utils";
import { ChatSession } from "@/prisma/types/generated/browser";

import type { ChatStatus } from "ai";
import type { ReactNode } from "react";

const ICON_MESSAGES: Partial<
  Record<ChatIconStatus, { icon: ReactNode; text: string }>
> = {
  aborted: {
    icon: (
      <LucideMessageCircleOff
        className="size-5 flex-none text-yellow-500 dark:text-yellow-500"
        strokeWidth={1.5}
      />
    ),
    text: "You stopped this reply",
  },
};

type ChatIconMessageProps = {
  chat?: ChatSession;
  liveStatus: ChatStatus;
};

export default function ChatIconMessage({
  chat,
  liveStatus,
}: ChatIconMessageProps) {
  const status = getChatIconStatus({ chat, liveStatus });
  const info = ICON_MESSAGES[status];
  if (!info) {
    return null;
  }

  return (
    <MessageWithImage
      title={info.text}
      image={
        <div className="flex w-full items-center">
          <span className="h-px flex-1 bg-gray-200 dark:bg-neutral-700" />
          <span className="flex size-10 flex-none items-center justify-center rounded-full border border-gray-200 dark:border-neutral-700">
            {info.icon}
          </span>
          <span className="h-px flex-1 bg-gray-200 dark:bg-neutral-700" />
        </div>
      }
      className="h-auto gap-2 px-0"
      titleClassName="text-xs leading-5 font-normal text-gray-500 select-none dark:text-gray-400"
    />
  );
}
