import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  useMessageActions,
  type UseMessageActionsParams,
} from "@/features/chat/hooks/use-message-actions";

import type { ChatUIMessage } from "@/types/chat";

const mockOpenChat = vi.hoisted(() => vi.fn());
const mockUpdate = vi.hoisted(() => vi.fn());
const mockFork = vi.hoisted(() => vi.fn());
const mockUser = vi.hoisted(() => ({
  chatSessions: [] as { id: string; title: string }[],
}));

vi.mock("@/features/chat/hooks/use-chat-session", () => ({
  useChatSession: () => ({ openChat: mockOpenChat }),
}));

vi.mock("@/features/chat/hooks/use-chat-sessions", () => ({
  useChatSessions: () => ({
    getChat: (id?: string) =>
      mockUser.chatSessions.find((chat) => chat.id === id),
  }),
}));

vi.mock("@/hooks/use-flag", () => ({
  useFlag: () => ({ values: {} }),
}));

vi.mock("uuid", () => ({
  v7: () => "01a0cacd-a092-706e-b0e8-63e89f857149",
}));

vi.mock("@/features/chat/actions", () => ({
  handleUpdateChatMessage: (...args: unknown[]) => mockUpdate(...args),
  handleForkChatSession: (...args: unknown[]) => mockFork(...args),
}));

const chatId = "01a0cacd-a092-706e-b0e8-63e89f857148";
const forkId = "01a0cacd-a092-706e-b0e8-63e89f857149";
const parent = { id: chatId, title: "Greetings" };
const fork = { id: forkId, title: "Greetings (fork)" };

function message({
  id,
  role,
  text,
}: Pick<ChatUIMessage, "id" | "role"> & { text: string }): ChatUIMessage {
  return {
    id,
    role,
    parts: [{ type: "text", text }],
    metadata: { timestamp: "2026-09-16T12:00:00.000Z" },
  };
}

const messages = [
  message({ id: "user-1", role: "user", text: "Hi" }),
  message({ id: "assistant-1", role: "assistant", text: "Hello!" }),
  message({ id: "user-2", role: "user", text: "What is Next.js?" }),
  message({ id: "assistant-2", role: "assistant", text: "A framework." }),
];

const setMessages = vi.fn();
const sendMessage = vi.fn();

function renderActions(options: Partial<UseMessageActionsParams> = {}) {
  return renderHook(() =>
    useMessageActions({
      chatId,
      messages,
      variant: "page",
      setMessages,
      sendMessage,
      ...options,
    })
  );
}

describe("useMessageActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser.chatSessions = [parent, fork];
    mockUpdate.mockResolvedValue({ success: true });
    mockFork.mockResolvedValue({ success: true });
    sendMessage.mockResolvedValue(undefined);
  });

  it("should skip a message with the wrong role or an unknown id", async () => {
    const { result } = renderActions();

    await act(() => result.current.retry("user-2"));
    await act(() => result.current.retry("missing"));
    await act(() =>
      result.current.edit({ messageId: "assistant-1", value: "Hi" })
    );

    expect(mockUpdate).not.toHaveBeenCalled();
  });

  describe("edit", () => {
    it("should persist, resend and exit edit mode", async () => {
      const { result } = renderActions();
      act(() => result.current.setEditingId("user-2"));

      await act(() =>
        result.current.edit({ messageId: "user-2", value: " Why Next.js? " })
      );

      const next = [
        ...messages.slice(0, 2),
        expect.objectContaining({
          id: "user-2",
          parts: [{ type: "text", text: "Why Next.js?" }],
        }),
      ];
      expect(mockUpdate).toHaveBeenCalledWith({
        id: chatId,
        status: "submitted",
        messages: next,
        actions: {
          edit: { lastMessageId: "user-2", timestamp: expect.any(String) },
        },
      });
      expect(setMessages).toHaveBeenCalledWith(next);
      expect(sendMessage).toHaveBeenCalledWith();
      expect(result.current.editingId).toBeUndefined();
    });

    it("should exit without saving when the text is unchanged", async () => {
      const { result } = renderActions();
      act(() => result.current.setEditingId("user-2"));

      await act(() =>
        result.current.edit({ messageId: "user-2", value: "What is Next.js?" })
      );

      expect(mockUpdate).not.toHaveBeenCalled();
      expect(result.current.editingId).toBeUndefined();
    });

    it("should stay in edit mode for empty text", async () => {
      const { result } = renderActions();
      act(() => result.current.setEditingId("user-2"));

      await act(() =>
        result.current.edit({ messageId: "user-2", value: " " })
      );

      expect(mockUpdate).not.toHaveBeenCalled();
      expect(result.current.editingId).toBe("user-2");
    });

    it("should keep the editor open and set the error on failure", async () => {
      mockUpdate.mockResolvedValue({ success: false });
      const { result } = renderActions();
      act(() => result.current.setEditingId("user-2"));

      await act(() =>
        result.current.edit({ messageId: "user-2", value: "Why Next.js?" })
      );

      expect(setMessages).not.toHaveBeenCalled();
      expect(sendMessage).not.toHaveBeenCalled();
      expect(result.current.editingId).toBe("user-2");
      expect(result.current.error).toBe(
        "Failed to save chat. Please try again."
      );
    });
  });

  describe("retry", () => {
    it("should trim the messages and persist the user message id", async () => {
      const { result } = renderActions();

      await act(() => result.current.retry("assistant-1"));

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: messages.slice(0, 1),
          actions: {
            retry: { lastMessageId: "user-1", timestamp: expect.any(String) },
          },
        })
      );
      expect(setMessages).toHaveBeenCalledWith(messages.slice(0, 1));
      expect(sendMessage).toHaveBeenCalledWith();
    });

    it("should stop loading and set the error when it throws", async () => {
      mockUpdate.mockRejectedValue(new Error("network"));
      const { result } = renderActions();

      await act(() => result.current.retry("assistant-1"));

      expect(sendMessage).not.toHaveBeenCalled();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBe(
        "Failed to save chat. Please try again."
      );
    });
  });

  describe("fork", () => {
    it("should open the fork on the page", async () => {
      const { result } = renderActions();

      await act(() => result.current.fork("assistant-1"));

      expect(mockFork).toHaveBeenCalledWith({
        id: forkId,
        title: "Greetings (fork)",
        messages: messages.slice(0, 2),
        action: {
          parentId: chatId,
          lastMessageId: "assistant-1",
          timestamp: expect.any(String),
        },
      });
      expect(mockOpenChat).toHaveBeenCalledWith({
        id: forkId,
        variant: "page",
        text: undefined,
      });
    });

    it("should open the fork with the draft in the side panel", async () => {
      const { result } = renderActions({ variant: "sidebar" });

      await act(() => result.current.fork("user-2"));

      expect(mockFork).toHaveBeenCalledWith(
        expect.objectContaining({ messages: messages.slice(0, 2) })
      );
      expect(mockOpenChat).toHaveBeenCalledWith({
        id: forkId,
        variant: "sidebar",
        text: "What is Next.js?",
      });
    });

    it("should open a new chat for the first message", async () => {
      const { result } = renderActions();

      await act(() => result.current.fork("user-1"));

      expect(mockFork).not.toHaveBeenCalled();
      expect(mockOpenChat).toHaveBeenCalledWith({
        variant: "page",
        text: "Hi",
      });
    });

    it("should wait for the fork to load before opening it", async () => {
      mockUser.chatSessions = [parent];
      const { result, rerender } = renderActions({ variant: "sidebar" });

      await act(() => result.current.fork("assistant-1"));

      expect(mockOpenChat).not.toHaveBeenCalled();
      expect(result.current.isLoading).toBe(true);

      // The revalidated layout brings the fork in a new array
      mockUser.chatSessions = [parent, fork];
      rerender();

      expect(mockOpenChat).toHaveBeenCalledWith(
        expect.objectContaining({ id: forkId })
      );
      expect(result.current.isLoading).toBe(false);
    });

    it("should set the error when the fork fails", async () => {
      mockFork.mockResolvedValue({ success: false });
      const { result } = renderActions();

      await act(() => result.current.fork("assistant-1"));

      expect(mockOpenChat).not.toHaveBeenCalled();
      expect(result.current.error).toBe(
        "Failed to fork chat. Please try again."
      );
    });

    it("should stop loading and set the error when it throws", async () => {
      mockFork.mockRejectedValue(new Error("network"));
      const { result } = renderActions();

      await act(() => result.current.fork("assistant-1"));

      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBe(
        "Failed to fork chat. Please try again."
      );
    });
  });
});
