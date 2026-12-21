import { chunk } from "lodash";

import {
  DEFAULT_PET_KIND,
  DEFAULT_PET_SIZE,
  DEFAULT_PET_STYLE,
  type PetKind,
  type PetStyle,
} from "@/components/pet/config";
import prisma from "@/lib/prisma-client";

import type { ChatUIMessage } from "@/types/chat";

const DRY_RUN = true;
const BATCH_SIZE = 10;

type PetInput = {
  kind?: PetKind;
  pet?: PetKind;
  style?: PetStyle;
  size?: number;
};

type MessagePart = ChatUIMessage["parts"][number];

function backfillPart(part: MessagePart): MessagePart {
  if (part.type !== "tool-showPet") {
    return part;
  }

  // Handle input data
  // Before RNT-108 the kind was saved as `input.pet`.
  const { pet, ...rest } = (part.input ?? {}) as PetInput;
  const kind = rest.kind ?? pet;
  const input = kind ? { ...rest, kind } : rest;
  if (part.state !== "output-available") {
    return { ...part, input };
  }

  const savedOutput = part.output as { pet?: unknown } | undefined;
  if (savedOutput?.pet) {
    return { ...part, input };
  }

  // Handle output data
  const output = {
    success: true,
    pet: {
      kind: input.kind ?? DEFAULT_PET_KIND,
      style: input.style ?? DEFAULT_PET_STYLE,
      size: input.size ?? DEFAULT_PET_SIZE,
    },
  };
  return { ...part, input, output };
}

function shouldUpdatePart(a: MessagePart, b: MessagePart) {
  return JSON.stringify(a) !== JSON.stringify(b);
}

function backfillMessages(messages: ChatUIMessage[]) {
  let isChanged = false;
  const nextMessages = messages.map((message) => ({
    ...message,
    parts: message.parts.map((part) => {
      const nextPart = backfillPart(part);
      const shouldUpdate = shouldUpdatePart(part, nextPart);
      isChanged = isChanged || shouldUpdate;
      if (DRY_RUN && shouldUpdate) {
        console.log(">>> parts:", JSON.stringify({ part, nextPart }, null, 2));
      }
      return nextPart;
    }),
  }));
  return { messages: nextMessages, isChanged };
}

async function backfillSession({
  id,
  messages,
}: {
  id: string;
  messages: ChatUIMessage[];
}) {
  const result = backfillMessages(messages);
  if (!result.isChanged) {
    return false;
  }
  if (DRY_RUN) {
    return true;
  }

  await prisma.chatSession.update({
    where: { id },
    data: { messages: result.messages },
  });
  return true;
}

async function runUser(userId: string) {
  const sessions = await prisma.chatSession.findMany({
    where: { userId },
    select: { id: true, messages: true },
  });

  let count = 0;
  for (const batch of chunk(sessions, BATCH_SIZE)) {
    const results = await Promise.all(
      batch.map((session) =>
        backfillSession({
          id: session.id,
          messages: session.messages,
        })
      )
    );
    count += results.filter(Boolean).length;
  }
  return count;
}

async function run() {
  console.log("RNT-108: backfill showPet input.kind and output.pet");

  if (DRY_RUN) {
    console.log("🧪 mode: DEV");
  } else {
    console.log("🚀 mode: PROD");
    await new Promise((resolve) => setTimeout(resolve, 4000));
  }

  const users = await prisma.user.findMany({ select: { id: true } });

  let sessionCount = 0;
  for (const user of users) {
    sessionCount += await runUser(user.id);
  }

  const action = DRY_RUN ? "to update" : "updated";
  console.log(
    `>>> users: ${users.length}, sessions ${action}: ${sessionCount}`
  );
}

run()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
