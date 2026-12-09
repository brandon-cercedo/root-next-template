// @vitest-environment node
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  fakeChatSessionComplete,
  fakeUserComplete,
} from "@/prisma/utils/fake-data";

import type { ChatUIMessage } from "@/types/chat";

const mockGetUser = vi.fn();
const mockGetChatSession = vi.fn();
const mockCreateChatSession = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/actions/db/user", () => ({
  getUser: () => mockGetUser(),
  getUserId: vi.fn(),
}));

vi.mock("@/services/chat-session", () => ({
  createChatSession: (...args: unknown[]) => mockCreateChatSession(...args),
  getChatSession: (...args: unknown[]) => mockGetChatSession(...args),
  deleteChatSession: vi.fn(),
  updateChatSession: vi.fn(),
}));

const mockRevalidatePath = vi.mocked(revalidatePath);

describe("handleForkChatSession", () => {
  const parentId = "01a0cacd-a092-706e-b0e8-63e89f857148";
  const forkId = "01a0cacd-a092-706e-b0e8-63e89f857149";
  const user = fakeUserComplete();
  const messages: ChatUIMessage[] = [
    {
      id: "msg-000000000001",
      role: "user",
      parts: [{ type: "text", text: "Hi" }],
      metadata: { timestamp: "2026-09-16T11:59:00.000Z" },
    },
    {
      id: "msg-000000000002",
      role: "assistant",
      parts: [{ type: "text", text: "Hello!" }],
      metadata: { timestamp: "2026-09-16T11:59:02.000Z", durationMs: 2000 },
    },
    {
      id: "msg-000000000003",
      role: "user",
      parts: [{ type: "text", text: "What is Next.js?" }],
      metadata: { timestamp: "2026-09-16T12:00:00.000Z" },
    },
  ];
  const parent = {
    ...fakeChatSessionComplete(),
    id: parentId,
    title: "Greetings",
    messages,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    mockGetUser.mockResolvedValue(user);
    mockGetChatSession.mockResolvedValue(parent);
    mockCreateChatSession.mockResolvedValue(undefined);
  });

  const payload = {
    id: forkId,
    title: "Greetings (fork)",
    messages: messages.slice(0, 2),
    action: {
      parentId,
      lastMessageId: messages[1].id,
      timestamp: "2026-09-16T12:01:00.000Z",
    },
  };

  type ForkParams = Parameters<
    typeof import("@/features/chat/actions").handleForkChatSession
  >[0];

  async function fork(params: Partial<ForkParams> = {}) {
    const { handleForkChatSession } = await import("@/features/chat/actions");
    return handleForkChatSession({ ...payload, ...params });
  }

  it("should return failure when unauthenticated", async () => {
    mockGetUser.mockResolvedValue(null);

    const result = await fork();

    expect(result).toEqual({ success: false, message: "Unauthorized" });
    expect(mockCreateChatSession).not.toHaveBeenCalled();
  });

  it("should reject invalid fork data", async () => {
    const empty = await fork({ messages: [] });
    const blank = await fork({ title: " " });
    const mismatch = await fork({ messages: messages.slice(0, 1) });
    const invalidId = await fork({ id: "nope" });
    const invalidParent = await fork({
      action: { ...payload.action, parentId: "nope" },
    });

    const failure = { success: false, message: "Invalid fork data" };
    expect(empty).toEqual(failure);
    expect(blank).toEqual(failure);
    expect(mismatch).toEqual(failure);
    expect(invalidId).toEqual(failure);
    expect(invalidParent).toEqual(failure);
    expect(mockGetChatSession).not.toHaveBeenCalled();
  });

  it("should fail when the parent is missing or archived", async () => {
    mockGetChatSession.mockResolvedValueOnce(null);
    const missing = await fork();
    mockGetChatSession.mockResolvedValueOnce({ ...parent, isArchived: true });
    const archived = await fork();

    const failure = { success: false, message: "Chat not available" };
    expect(missing).toEqual(failure);
    expect(archived).toEqual(failure);
    expect(mockCreateChatSession).not.toHaveBeenCalled();
  });

  it("should create the fork with the given data", async () => {
    const result = await fork();

    expect(result).toEqual({ success: true });
    expect(mockGetChatSession).toHaveBeenCalledWith({
      id: parentId,
      userId: user.id,
    });
    expect(mockCreateChatSession).toHaveBeenCalledWith({
      id: forkId,
      title: payload.title,
      userId: user.id,
      messages: payload.messages,
      status: "ready",
      lastMessageAt: new Date("2026-09-16T11:59:02.000Z"),
      actions: { fork: payload.action },
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/dashboard", "layout");
  });
});
