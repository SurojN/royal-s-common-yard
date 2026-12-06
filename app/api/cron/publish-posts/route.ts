import { NextResponse } from "next/server";
import { PostStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const due = await prisma.post.findMany({
    where: { status: PostStatus.SCHEDULED, scheduledAt: { lte: now } },
    select: { id: true, scheduledAt: true },
  });
  let published = 0;
  for (const post of due) {
    if (!post.scheduledAt) continue;
    const result = await prisma.post.updateMany({
      where: { id: post.id, status: PostStatus.SCHEDULED, scheduledAt: { lte: now } },
      data: { status: PostStatus.PUBLISHED, publishedAt: post.scheduledAt, scheduledAt: null },
    });
    published += result.count;
  }
  if (published > 0) revalidatePath("/posts");
  return NextResponse.json({ published });
}
