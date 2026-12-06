import { PostStatus, Prisma } from "@prisma/client";

/** Posts become public at their exact scheduled time, even if the daily cron has not reconciled their status yet. */
export function publicPostWhere(now = new Date()): Prisma.PostWhereInput {
  return {
    OR: [
      { status: PostStatus.PUBLISHED, publishedAt: { lte: now } },
      { status: PostStatus.SCHEDULED, scheduledAt: { lte: now } },
    ],
  };
}
