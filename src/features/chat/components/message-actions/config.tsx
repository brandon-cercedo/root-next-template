import { LucideGitBranch, LucidePencil, LucideRefreshCw } from "lucide-react";

import type { ChatActionType } from "@/types/chat";

export type ActionButtonInfo = {
  label: string;
  description: string;
  icon: React.ReactNode;
};

export const ACTION_BUTTONS = {
  fork: {
    label: "Fork chat",
    description:
      "Start a new chat from this message. This chat stays as it is.",
    icon: <LucideGitBranch className="size-3.5" />,
  },
  retry: {
    label: "Retry",
    description:
      "Generate a new reply. This reply and every message after it will be deleted.",
    icon: <LucideRefreshCw className="size-3.5" />,
  },
  edit: {
    label: "Edit message",
    description:
      "Change this message and resend it. Every message after it will be deleted.",
    icon: <LucidePencil className="size-3.5" />,
  },
} satisfies Record<ChatActionType, ActionButtonInfo>;
