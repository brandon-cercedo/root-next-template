// @vitest-environment node
import { describe, expect, it } from "vitest";

import { isMessageResent } from "@/features/chat/utils";

const action = {
  lastMessageId: "user-1",
  timestamp: "2026-09-16T12:00:00.000Z",
};
const fork = { ...action, parentId: "chat-1" };

describe("isMessageResent", () => {
  it.each([
    ["edit", { edit: action }],
    ["retry", { retry: action }],
  ] as const)("should return true for a saved %s", (type, actions) => {
    expect(isMessageResent(actions, type)).toBe(true);
  });

  it.each([
    ["edit", { retry: action }],
    ["retry", { edit: action }],
    ["edit", { fork }],
    ["retry", {}],
    ["edit", null],
  ] as const)("should return false for %s with %o", (type, actions) => {
    expect(isMessageResent(actions, type)).toBe(false);
  });
});
