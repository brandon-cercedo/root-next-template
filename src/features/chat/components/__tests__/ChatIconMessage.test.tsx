import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ChatIconMessage from "@/features/chat/components/ChatIconMessage";
import { fakeChatSessionComplete } from "@/prisma/utils/fake-data";

import type { ChatStatus } from "ai";

const abortedChat = {
  ...fakeChatSessionComplete(),
  status: "aborted" as const,
};

describe("ChatIconMessage", () => {
  it("should show the stopped message for an aborted chat", () => {
    render(<ChatIconMessage chat={abortedChat} liveStatus="ready" />);

    expect(screen.getByText("You stopped this reply")).toBeDefined();
  });

  it.each<ChatStatus>(["submitted", "streaming"])(
    "should show nothing while the live chat is %s",
    (liveStatus) => {
      const { container } = render(
        <ChatIconMessage chat={abortedChat} liveStatus={liveStatus} />
      );

      expect(container.innerHTML).toBe("");
    }
  );

  it.each([
    ["there is no chat", undefined],
    ["the chat is ready", fakeChatSessionComplete()],
    ["the chat is archived", { ...abortedChat, isArchived: true }],
  ])("should show nothing when %s", (_, chat) => {
    const { container } = render(
      <ChatIconMessage chat={chat} liveStatus="ready" />
    );

    expect(container.innerHTML).toBe("");
  });
});
