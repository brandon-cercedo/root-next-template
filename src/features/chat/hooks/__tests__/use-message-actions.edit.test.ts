import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMessageActions } from "@/features/chat/hooks/use-message-actions";

import type { ChatUIMessage } from "@/types/chat";

const mockUpdate = vi.hoisted(() => vi.fn());
const mockOpenConfirmation = vi.hoisted(() => vi.fn());
const mockUser = vi.hoisted(() => ({
  chatSessions: [] as {
    id: string;
    title: string;
    actions?: PrismaJson.ChatSessionActions | null;
  }[],
}));

vi.mock("@/features/chat/hooks/use-chat-session", () => ({
  useChatSession: () => ({ openChat: vi.fn() }),
}));

vi.mock("@/features/chat/hooks/use-chat-sessions", () => ({
  useChatSessions: () => ({
    getChat: (id?: string) =>
      mockUser.chatSessions.find((chat) => chat.id === id),
  }),
}));

vi.mock("@/hooks/use-confirmation-modal", () => ({
  useConfirmationModal: () => ({ openConfirmation: mockOpenConfirmation }),
}));

vi.mock("@/hooks/use-flag", () => ({
  useFlag: () => ({ values: {} }),
}));

vi.mock("@/features/chat/actions", () => ({
  handleUpdateChatMessage: (...args: unknown[]) => mockUpdate(...args),
  handleForkChatSession: vi.fn(),
}));

const chatId = "01a0cacd-a092-706e-b0e8-63e89f857148";
const action = {
  lastMessageId: "user-1",
  timestamp: "2026-09-16T12:00:00.000Z",
};
const parent = {
  id: chatId,
  title: "Greetings",
  actions: { edit: action, retry: action },
};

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

function renderActions() {
  return renderHook(() =>
    useMessageActions({
      chatId,
      messages,
      variant: "page",
      setMessages,
      sendMessage,
    })
  );
}

describe("useMessageActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser.chatSessions = [parent];
    mockUpdate.mockResolvedValue({ success: true });
    sendMessage.mockResolvedValue(undefined);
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

    it("should keep the editor open until the first edit is confirmed", async () => {
      mockUser.chatSessions = [{ ...parent, actions: null }];
      const { result } = renderActions();
      act(() => result.current.setEditingId("user-2"));

      await act(() =>
        result.current.edit({ messageId: "user-2", value: "Why Next.js?" })
      );

      expect(mockUpdate).not.toHaveBeenCalled();
      expect(result.current.editingId).toBe("user-2");
      const [options] = mockOpenConfirmation.mock.calls[0];
      expect(options.closeButton.label).toBe("Cancel");
      expect(options.confirmButton.label).toBe("Delete and resend");

      await act(() => options.confirmButton.handler());

      expect(mockUpdate).toHaveBeenCalledOnce();
      expect(sendMessage).toHaveBeenCalledWith();
      expect(result.current.editingId).toBeUndefined();
    });

    it("should not ask when the text is unchanged", async () => {
      mockUser.chatSessions = [{ ...parent, actions: null }];
      const { result } = renderActions();

      await act(() =>
        result.current.edit({ messageId: "user-2", value: "What is Next.js?" })
      );

      expect(mockOpenConfirmation).not.toHaveBeenCalled();
    });

    it("should ask for the first edit", async () => {
      mockUser.chatSessions = [{ ...parent, actions: { retry: action } }];
      const { result } = renderActions();
      const value = "Why Next.js?";

      await act(() => result.current.retry("assistant-1"));
      expect(mockOpenConfirmation).not.toHaveBeenCalled();
      expect(mockUpdate).toHaveBeenCalledOnce();

      await act(() => result.current.edit({ messageId: "user-2", value }));
      expect(mockOpenConfirmation).toHaveBeenCalledOnce();
      expect(mockUpdate).toHaveBeenCalledOnce();
    });
  });
});
