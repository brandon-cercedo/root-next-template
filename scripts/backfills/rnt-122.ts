import { chunk } from "lodash";

import prisma from "@/lib/prisma-client";

const DRY_RUN = true;
const BATCH_SIZE = 10;

async function backfillUser(userId: string) {
  const chatSessions = await prisma.chatSession.findMany({
    where: { userId },
    select: { id: true, updatedAt: true },
  });
  console.log(`>>> user ${userId}: ${chatSessions.length} chat sessions`);

  if (DRY_RUN) {
    return 0;
  }

  for (const batch of chunk(chatSessions, BATCH_SIZE)) {
    await Promise.all(
      batch.map(({ id, updatedAt }) =>
        prisma.chatSession.update({
          where: { id },
          data: { statusUpdatedAt: updatedAt, updatedAt },
        })
      )
    );
  }

  return chatSessions.length;
}

async function run() {
  console.log("RNT-122: backfill ChatSession.statusUpdatedAt");

  if (DRY_RUN) {
    console.log("🧪 mode: DEV");
  } else {
    console.log("🚀 mode: PROD");
    await new Promise((resolve) => setTimeout(resolve, 4000));
  }

  const users = await prisma.user.findMany({ select: { id: true } });
  console.log(">>> users:", users.length);

  let total = 0;
  for (const user of users) {
    total += await backfillUser(user.id);
  }
  console.log("<<< updated chat sessions:", total);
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
