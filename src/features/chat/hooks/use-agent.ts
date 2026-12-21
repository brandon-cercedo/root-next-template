"use client";

import { Chat, useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
  type ChatOnToolCallCallback,
} from "ai";
import { useRouter } from "next/navigation";

import {
  DEFAULT_PET_KIND,
  DEFAULT_PET_SIZE,
  DEFAULT_PET_STYLE,
} from "@/components/pet/config";
import { useChatInstances } from "@/hooks/use-chat-instances";
import { useKeyboard } from "@/hooks/use-keyboard";
import { paths } from "@/lib/config/paths";

import { KeyboardCommandInput, ShowPetInput } from "../schema/tools";

import type { ChatUIMessage } from "@/types/chat";

type AgentChat = Chat<ChatUIMessage>;

type AgentToolCall = Parameters<
  ChatOnToolCallCallback<ChatUIMessage>
>[0]["toolCall"];

type UseAgentParams = {
  id: string;
  initialMessages?: ChatUIMessage[];
};

export function useAgent({ id, initialMessages }: UseAgentParams) {
  const router = useRouter();
  const { getOrCreateInstance } = useChatInstances();
  const { commandsByIdRef } = useKeyboard();

  const runKeyboardCommand = (toolCall: AgentToolCall, chat: AgentChat) => {
    const commandId = (toolCall.input as KeyboardCommandInput).commandId;
    if (!commandId) {
      chat.addToolOutput({
        tool: toolCall.toolName,
        toolCallId: toolCall.toolCallId,
        state: "output-error",
        errorText: "Missing commandId for tool call.",
      });
      return;
    }

    const command = commandsByIdRef.current.get(commandId);
    if (!command) {
      chat.addToolOutput({
        tool: toolCall.toolName,
        toolCallId: toolCall.toolCallId,
        state: "output-error",
        errorText: `Command "${commandId}" is not available (missing from registry or not permitted).`,
      });
      return;
    }

    try {
      command.run();
      chat.addToolOutput({
        tool: toolCall.toolName,
        toolCallId: toolCall.toolCallId,
        output: { success: true, commandId },
      });
    } catch {
      chat.addToolOutput({
        tool: toolCall.toolName,
        toolCallId: toolCall.toolCallId,
        state: "output-error",
        errorText: `Failed to run command "${commandId}".`,
      });
    }
  };

  const showPet = (toolCall: AgentToolCall, chat: AgentChat) => {
    const input = toolCall.input as ShowPetInput;
    const output = {
      success: true,
      pet: {
        kind: input.kind ?? DEFAULT_PET_KIND,
        style: input.style ?? DEFAULT_PET_STYLE,
        size: input.size ?? DEFAULT_PET_SIZE,
      },
    };

    chat.addToolOutput({
      tool: toolCall.toolName,
      toolCallId: toolCall.toolCallId,
      output,
    });
  };

  const createInstance = () => {
    const chat: AgentChat = new Chat({
      id,
      messages: initialMessages,
      transport: new DefaultChatTransport({
        api: paths.api.chat(),
        body: () => ({
          keyboardCommandIds: Array.from(commandsByIdRef.current.values())
            .filter((command) => command.inAgent !== false)
            .map((command) => command.id),
          chatId: id,
        }),
      }),
      sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
      onFinish: () => router.refresh(),
      onToolCall: async ({ toolCall }) => {
        if (toolCall.dynamic) {
          return;
        }

        if (toolCall.toolName === "runKeyboardCommand") {
          runKeyboardCommand(toolCall, chat);
        }

        if (toolCall.toolName === "showPet") {
          showPet(toolCall, chat);
        }
      },
    });
    return chat;
  };

  // eslint-disable-next-line react-hooks/refs -- create only stores deferred readers; .current is not read during this render call.
  const instance = getOrCreateInstance({ id, create: createInstance });

  const chat = useChat({ chat: instance });

  const sendMessage: typeof chat.sendMessage = (message, options) =>
    chat.sendMessage(message, options);

  return {
    messages: chat.messages,
    sendMessage,
    setMessages: chat.setMessages,
    status: chat.status,
    stop: chat.stop,
    error: chat.error,
    addToolOutput: chat.addToolOutput,
  };
}
