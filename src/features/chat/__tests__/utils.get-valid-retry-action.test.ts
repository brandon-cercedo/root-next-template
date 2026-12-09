// @vitest-environment node
import { describe, expect, it } from "vitest";

import { getValidRetryAction } from "@/features/chat/utils";

import type { ChatUIMessage } from "@/types/chat";

function message({
  id,
  role,
  text = "",
  timestamp = "2026-09-16T12:00:00.000Z",
}: {
  id: string;
  role: ChatUIMessage["role"];
  text?: string;
  timestamp?: string;
}): ChatUIMessage {
  return {
    id,
    role,
    parts: [{ type: "text", text }],
    metadata: { timestamp },
  };
}

describe("getValidRetryAction", () => {
  const userMessage = message({
    id: "user-2",
    role: "user",
    timestamp: "2026-09-16T12:00:00.000Z",
  });

  function retryAt(timestamp: string, lastMessageId = "user-2") {
    return { retry: { lastMessageId, timestamp } };
  }

  it("should return the retry when the id matches and it is newer", () => {
    const actions = retryAt("2026-09-16T12:05:00.000Z");

    expect(getValidRetryAction({ actions, userMessage })).toBe(actions.retry);
  });

  it("should return the retry when it has the same timestamp", () => {
    const actions = retryAt("2026-09-16T12:00:00.000Z");

    expect(getValidRetryAction({ actions, userMessage })).toBe(actions.retry);
  });

  it("should return undefined without a retry", () => {
    expect(
      getValidRetryAction({ actions: null, userMessage })
    ).toBeUndefined();
    expect(getValidRetryAction({ actions: {}, userMessage })).toBeUndefined();
  });

  it("should return undefined for a different user message", () => {
    const actions = retryAt("2026-09-16T12:05:00.000Z", "user-1");

    expect(getValidRetryAction({ actions, userMessage })).toBeUndefined();
  });

  it("should return undefined when the message was edited later", () => {
    const actions = retryAt("2026-09-16T11:59:00.000Z");

    expect(getValidRetryAction({ actions, userMessage })).toBeUndefined();
  });

  it("should return undefined without a user message", () => {
    const actions = retryAt("2026-09-16T12:05:00.000Z");

    expect(getValidRetryAction({ actions })).toBeUndefined();
  });
});
