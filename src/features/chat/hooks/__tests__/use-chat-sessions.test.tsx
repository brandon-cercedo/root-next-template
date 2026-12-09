import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ChatSessionsProvider,
  useChatSessions,
} from "@/features/chat/hooks/use-chat-sessions";
import { fakeChatSessionComplete } from "@/prisma/utils/fake-data";

const chat = fakeChatSessionComplete();
const mockUser = vi.hoisted(() => ({ chatSessions: [] as unknown[] }));

vi.mock("@/hooks/use-user", () => ({
  useUser: () => ({ user: { chatSessions: mockUser.chatSessions } }),
}));

function Wrapper({ children }: { children: React.ReactNode }) {
  return <ChatSessionsProvider>{children}</ChatSessionsProvider>;
}

function renderChatSessions() {
  return renderHook(() => useChatSessions(), { wrapper: Wrapper });
}

describe("useChatSessions", () => {
  it("should throw when used outside ChatSessionsProvider", () => {
    expect(() => renderHook(() => useChatSessions())).toThrow(
      "useChatSessions must be used within a ChatSessionsProvider"
    );
  });

  it("should start with every chat as read", () => {
    const { result } = renderChatSessions();

    expect(result.current.isRead("chat-1")).toBe(true);
  });

  describe("setIsRead to false", () => {
    it("should mark only the given chat as unread", () => {
      const { result } = renderChatSessions();

      act(() => {
        result.current.setIsRead("chat-1", false);
      });

      expect(result.current.isRead("chat-1")).toBe(false);
      expect(result.current.isRead("chat-2")).toBe(true);
    });

    it("should skip the update when the chat is already unread", () => {
      let renders = 0;
      const { result } = renderHook(
        () => {
          renders += 1;
          return useChatSessions();
        },
        { wrapper: Wrapper }
      );

      act(() => {
        result.current.setIsRead("chat-1", false);
      });
      const rendersAfterFirst = renders;
      act(() => {
        result.current.setIsRead("chat-1", false);
      });

      expect(renders).toBe(rendersAfterFirst);
    });
  });

  describe("setIsRead to true", () => {
    it("should mark an unread chat as read", () => {
      const { result } = renderChatSessions();

      act(() => {
        result.current.setIsRead("chat-1", false);
        result.current.setIsRead("chat-2", false);
      });
      act(() => {
        result.current.setIsRead("chat-1", true);
      });

      expect(result.current.isRead("chat-1")).toBe(true);
      expect(result.current.isRead("chat-2")).toBe(false);
    });

    it("should skip the update when the chat is already read", () => {
      let renders = 0;
      const { result } = renderHook(
        () => {
          renders += 1;
          return useChatSessions();
        },
        { wrapper: Wrapper }
      );
      const rendersAtStart = renders;

      act(() => {
        result.current.setIsRead("chat-1", true);
      });

      expect(renders).toBe(rendersAtStart);
    });
  });

  describe("getChat", () => {
    beforeEach(() => {
      mockUser.chatSessions = [chat];
    });

    it("should find a chat by id", () => {
      const { result } = renderChatSessions();

      expect(result.current.getChat(chat.id)).toBe(chat);
    });

    it("should be undefined for a missing id or no id", () => {
      const { result } = renderChatSessions();

      expect(result.current.getChat("missing")).toBeUndefined();
      expect(result.current.getChat()).toBeUndefined();
    });

    it("should keep the same function while the list is unchanged", () => {
      const { result, rerender } = renderChatSessions();
      const { getChat } = result.current;

      rerender();
      expect(result.current.getChat).toBe(getChat);

      mockUser.chatSessions = [chat];
      rerender();
      expect(result.current.getChat).not.toBe(getChat);
    });
  });
});
