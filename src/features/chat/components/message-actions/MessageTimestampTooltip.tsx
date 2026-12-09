"use client";

import { UIMessage } from "ai";
import moment from "moment";

import Tooltip from "@/components/ui/Tooltip";
import { humanizeDate } from "@/lib/utils/date";

import type { ChatMessageMetadata } from "@/types/chat";

function getDurationSeconds(durationMs: number) {
  return Math.round(durationMs / 1000);
}

export default function MessageTimestampTooltip({
  metadata,
  role,
}: {
  metadata: ChatMessageMetadata;
  role: UIMessage["role"];
}) {
  const { timestamp, durationMs } = metadata;
  const fullTimestamp = moment(timestamp).format("MMM D, YYYY h:mm A");
  return (
    <Tooltip
      content={
        <div className="flex flex-col gap-1">
          <span>{fullTimestamp}</span>
          {role === "assistant" && durationMs != null && (
            <span className="text-[11px] text-gray-500 dark:text-neutral-400">
              {`Worked for ${getDurationSeconds(durationMs)}s`}
            </span>
          )}
        </div>
      }
    >
      <span className="text-xs text-gray-500 dark:text-neutral-400">
        {humanizeDate(timestamp, "xs")}
      </span>
    </Tooltip>
  );
}
