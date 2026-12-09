// @vitest-environment node
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeChatSessionComplete } from "@/prisma/utils/fake-data";

import type { ChatUIMessage } from "@/types/chat";

const mockGetUserId = vi.fn();
const mockUpdateChatSession = vi.fn();
const mockGetChatSession = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/actions/db/user", () => ({
  getUser: vi.fn(),
  getUserId: () => mockGetUserId(),
}));

vi.mock("@/services/chat-session", () => ({
  createChatSession: vi.fn(),
  deleteChatSession: vi.fn(),
  getChatSession: (...args: unknown[]) => mockGetChatSession(...args),
  updateChatSession: (...args: unknown[]) => mockUpdateChatSession(...args),
}));

const mockRevalidatePath = vi.mocked(revalidatePath);

describe("handleUpdateChatMessage", () => {
  const chatId = "01a0cacd-a092-706e-b0e8-63e89f857148";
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

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    mockGetUserId.mockResolvedValue("user-1");
  });

  async function update(params: {
    status: string;
    messages: unknown[];
    actions?: unknown;
  }) {
    const { handleUpdateChatMessage } =
      await import("@/features/chat/actions");
    return handleUpdateChatMessage({
      id: chatId,
      ...params,
    } as Parameters<typeof handleUpdateChatMessage>[0]);
  }

  it("should save status, messages and last message time", async () => {
    mockUpdateChatSession.mockResolvedValue(fakeChatSessionComplete());

    const result = await update({ status: "submitted", messages });

    expect(result).toEqual({ success: true });
    expect(mockUpdateChatSession).toHaveBeenCalledWith({
      id: chatId,
      userId: "user-1",
      data: {
        status: "submitted",
        messages,
        lastMessageAt: new Date("2026-09-16T12:00:00.000Z"),
      },
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("should return failure when unauthenticated", async () => {
    mockGetUserId.mockResolvedValue(null);

    const result = await update({ status: "submitted", messages });

    expect(result).toEqual({ success: false, message: "Unauthorized" });
    expect(mockUpdateChatSession).not.toHaveBeenCalled();
  });

  it("should reject an unknown status", async () => {
    const result = await update({ status: "unknown", messages });

    expect(result).toEqual({
      success: false,
      message: "Invalid chat message data",
    });
    expect(mockUpdateChatSession).not.toHaveBeenCalled();
  });

  it("should reject an invalid chat message", async () => {
    const result = await update({
      status: "submitted",
      messages: [{ id: "msg-000000000001", role: "user" }],
    });

    expect(result).toEqual({
      success: false,
      message: "Invalid chat message data",
    });
    expect(mockUpdateChatSession).not.toHaveBeenCalled();
  });

  it("should return failure when update throws", async () => {
    mockUpdateChatSession.mockRejectedValue(new Error("not found"));

    const result = await update({ status: "submitted", messages });

    expect(result).toEqual({
      success: false,
      message: "Failed to save message",
    });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("should merge actions into the stored ones and keep fork", async () => {
    const fork = {
      parentId: "01a0cacd-a092-706e-b0e8-63e89f857149",
      lastMessageId: "msg-000000000002",
      timestamp: "2026-09-16T11:00:00.000Z",
    };
    const retry = {
      lastMessageId: "msg-000000000003",
      timestamp: "2026-09-16T12:01:00.000Z",
    };
    mockGetChatSession.mockResolvedValue({
      ...fakeChatSessionComplete(),
      actions: { fork },
    });
    mockUpdateChatSession.mockResolvedValue(fakeChatSessionComplete());

    const result = await update({
      status: "submitted",
      messages,
      actions: { retry },
    });

    expect(result).toEqual({ success: true });
    expect(mockGetChatSession).toHaveBeenCalledWith({
      id: chatId,
      userId: "user-1",
    });
    expect(mockUpdateChatSession).toHaveBeenCalledWith({
      id: chatId,
      userId: "user-1",
      data: expect.objectContaining({
        actions: { fork, retry },
      }),
    });
  });

  it("should fail without updating when the chat is missing", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockGetChatSession.mockResolvedValue(null);

    try {
      const result = await update({
        status: "submitted",
        messages,
        actions: {
          retry: {
            lastMessageId: "msg-000000000003",
            timestamp: "2026-09-16T12:01:00.000Z",
          },
        },
      });

      expect(result).toEqual({
        success: false,
        message: "Chat not found or archived",
      });
      expect(mockUpdateChatSession).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("should fail without updating when the chat is archived", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockGetChatSession.mockResolvedValue({
      ...fakeChatSessionComplete(),
      isArchived: true,
    });

    try {
      const result = await update({
        status: "submitted",
        messages,
        actions: {
          retry: {
            lastMessageId: "msg-000000000003",
            timestamp: "2026-09-16T12:01:00.000Z",
          },
        },
      });

      expect(result).toEqual({
        success: false,
        message: "Chat not found or archived",
      });
      expect(mockUpdateChatSession).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("should leave actions untouched without them", async () => {
    mockUpdateChatSession.mockResolvedValue(fakeChatSessionComplete());

    await update({ status: "submitted", messages });

    const { data } = mockUpdateChatSession.mock.calls[0]![0];
    expect(data).not.toHaveProperty("actions");
    expect(mockGetChatSession).not.toHaveBeenCalled();
  });
});
