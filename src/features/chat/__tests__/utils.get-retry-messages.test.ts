// @vitest-environment node
import { describe, expect, it } from "vitest";

import { getRetryMessages } from "@/features/chat/utils";

import type { ChatUIMessage } from "@/types/chat";

function message(id: string, role: ChatUIMessage["role"]): ChatUIMessage {
  return {
    id,
    role,
    parts: [{ type: "text", text: "" }],
    metadata: { timestamp: "2026-09-16T12:00:00.000Z" },
  };
}

describe("getRetryMessages", () => {
  const messages = [
    message("user-1", "user"),
    message("assistant-1", "assistant"),
    message("user-2", "user"),
    message("assistant-2", "assistant"),
  ];

  it("should return the assistant message and the user message before it", () => {
    expect(getRetryMessages({ messages, messageId: "assistant-2" })).toEqual({
      index: 3,
      userMessage: messages[2],
      assistantMessage: messages[3],
    });
  });

  it("should return undefined for a user message", () => {
    expect(
      getRetryMessages({ messages, messageId: "user-2" })
    ).toBeUndefined();
  });

  it("should return undefined for an unknown id", () => {
    expect(
      getRetryMessages({ messages, messageId: "missing" })
    ).toBeUndefined();
  });

  it("should return undefined without a user message before it", () => {
    const orphan = [message("assistant-1", "assistant")];

    expect(
      getRetryMessages({ messages: orphan, messageId: "assistant-1" })
    ).toBeUndefined();
  });
});
