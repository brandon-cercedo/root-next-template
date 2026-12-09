"use client";

import moment from "moment";
import Link from "next/link";
import { Fragment } from "react";

import { useChatSession } from "@/features/chat/hooks/use-chat-session";
import { useChatSessions } from "@/features/chat/hooks/use-chat-sessions";
import { paths } from "@/lib/config/paths";
import { ChatSession } from "@/prisma/types/generated/browser";

import type { ChatVariant } from "@/features/chat/hooks/use-chat-session";

type ChatForkedFromProps = {
  parentId?: string;
  variant: ChatVariant;
};

function ChatForkedFrom({ parentId, variant }: ChatForkedFromProps) {
  const { getChat } = useChatSessions();
  const { openChat } = useChatSession();

  const parent = getChat(parentId);
  if (!parent) {
    return null;
  }

  return (
    <Fragment>
      {" · Forked from "}
      {variant === "sidebar" ? (
        <button
          type="button"
          className="underline hover:text-blue-600 focus:text-blue-600 focus:outline-hidden dark:hover:text-blue-500 dark:focus:text-blue-500"
          onClick={() => openChat({ id: parent.id })}
        >
          {parent.title}
        </button>
      ) : (
        <Link
          href={paths.dashboard.chat(parent.id)}
          className="underline hover:text-blue-600 focus:text-blue-600 focus:outline-hidden dark:hover:text-blue-500 dark:focus:text-blue-500"
        >
          {parent.title}
        </Link>
      )}
    </Fragment>
  );
}

type ChatCreatedAtProps = {
  chat?: ChatSession;
  variant: ChatVariant;
};

export default function ChatCreatedAt({ chat, variant }: ChatCreatedAtProps) {
  if (!chat) {
    return null;
  }

  return (
    <div className="py-2.5 text-center text-xs text-gray-500 select-none dark:text-neutral-400">
      {moment(chat.createdAt).format("MMM D [at] h:mm A")}
      <ChatForkedFrom
        parentId={chat.actions?.fork?.parentId}
        variant={variant}
      />
    </div>
  );
}
