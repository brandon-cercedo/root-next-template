// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockGetChatSession = vi.fn();
const mockToUIMessageStream = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/actions/db/user", () => ({
  getUserId: () => Promise.resolve("user-1"),
}));
vi.mock("@/services/chat-session", () => ({
  getChatSession: (...args: unknown[]) => mockGetChatSession(...args),
  updateChatSession: vi.fn(),
}));
vi.mock("@/lib/flags", () => ({
  serverDebugFlag: () => Promise.resolve(false),
}));
vi.mock("@/features/chat/services/tools/create-chat-tools", () => ({
  createChatTools: () => ({}),
}));
vi.mock("@/features/chat/services/tools/create-repair-tool-call", () => ({
  createRepairToolCall: () => vi.fn(),
}));
vi.mock("@ai-sdk/openai", () => ({
  openai: (model: string) => ({ modelId: model }),
}));
vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ai")>();
  return {
    ...actual,
    streamText: () => ({ stream: "mock-stream" }),
    convertToModelMessages: () => Promise.resolve([]),
    toUIMessageStream: (...args: unknown[]) => mockToUIMessageStream(...args),
    createUIMessageStreamResponse: () => new Response("ok"),
  };
});

const chatId = "01a0cacd-a092-706e-b0e8-63e89f857148";
const userMessageId = "msg-000000000003";
const sentAt = "2026-09-16T12:00:00.000Z";
const body = {
  chatId,
  keyboardCommandIds: [],
  messages: [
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
      metadata: { timestamp: "2026-09-16T11:59:02.000Z" },
    },
    {
      id: userMessageId,
      role: "user",
      parts: [{ type: "text", text: "What is Next.js?" }],
      metadata: { timestamp: sentAt },
    },
  ],
};

describe("POST /api/chat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function getDurationMs({
    retry,
    outputAt,
  }: {
    retry?: { lastMessageId: string; timestamp: string };
    outputAt: string;
  }) {
    mockGetChatSession.mockResolvedValue({
      id: chatId,
      actions: retry ? { retry } : null,
    });

    const { POST } = await import("@/app/api/chat/route");
    await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        body: JSON.stringify(body),
      })
    );

    vi.setSystemTime(new Date(outputAt));
    const { messageMetadata } = mockToUIMessageStream.mock.calls[0]![0];
    return messageMetadata({ part: { type: "finish" } }).durationMs;
  }

  describe("retry action", () => {
    it("should measure from the user message without a retry", async () => {
      const durationMs = await getDurationMs({
        outputAt: "2026-09-16T12:00:02.000Z",
      });

      expect(durationMs).toBe(2000);
    });

    it("should measure from a later retry of the last user message", async () => {
      const durationMs = await getDurationMs({
        retry: {
          lastMessageId: userMessageId,
          timestamp: "2026-09-16T12:10:00.000Z",
        },
        outputAt: "2026-09-16T12:10:03.000Z",
      });

      expect(durationMs).toBe(3000);
    });

    it("should ignore a retry of another user message", async () => {
      const durationMs = await getDurationMs({
        retry: {
          lastMessageId: "msg-000000000001",
          timestamp: "2026-09-16T12:10:00.000Z",
        },
        outputAt: "2026-09-16T12:10:03.000Z",
      });

      expect(durationMs).toBe(603000);
    });

    it("should ignore a retry older than the user message", async () => {
      const durationMs = await getDurationMs({
        retry: {
          lastMessageId: userMessageId,
          timestamp: "2026-09-16T11:50:00.000Z",
        },
        outputAt: "2026-09-16T12:00:02.000Z",
      });

      expect(durationMs).toBe(2000);
    });
  });
});
