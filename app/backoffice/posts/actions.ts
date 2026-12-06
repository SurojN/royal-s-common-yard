"use server";

import { PostStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";

const postInput = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(180),
  slug: z.string().trim().min(1, "Enter a URL slug.").max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens in the URL slug."),
  content: z.string().trim().min(1, "Write some post content.").max(500_000),
  excerpt: z.string().max(5_000), featuredImage: z.union([z.literal(""), z.string().url().max(2_000)]),
  seoTitle: z.string().max(180), seoDescription: z.string().max(5_000),
  categoryId: z.string(), newCategory: z.string().trim().max(80), tags: z.string().max(1_000), status: z.nativeEnum(PostStatus), scheduledAt: z.string(),
});
type SaveState = { error?: string };
function makeSlug(value: string) { return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

export async function savePost(_previous: SaveState, form: FormData): Promise<SaveState> {
  const user = await requireStaff();
  const id = String(form.get("id") || "");
  const parsed = postInput.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Check the post details and try again." };
  const value = parsed.data;
  let category = value.categoryId ? await prisma.category.findUnique({ where: { id: value.categoryId }, select: { id: true } }) : null;
  if (value.categoryId && !category) return { error: "The selected category no longer exists. Refresh and try again." };
  if (!category && value.newCategory) {
    const slug = makeSlug(value.newCategory);
    if (!slug) return { error: "Enter a valid category name." };
    category = await prisma.category.upsert({ where: { slug }, create: { name: value.newCategory, slug }, update: {} });
  }
  const tagsBySlug = new Map<string, string>();
  for (const name of value.tags.split(",").map((tag) => tag.trim()).filter(Boolean)) {
    const slug = makeSlug(name);
    if (!slug) continue;
    const tag = await prisma.tag.upsert({ where: { slug }, create: { name, slug }, update: {} });
    tagsBySlug.set(slug, tag.id);
  }
  const schedule = value.scheduledAt ? new Date(value.scheduledAt) : null;
  if (value.status === PostStatus.SCHEDULED && (!schedule || Number.isNaN(schedule.getTime()) || schedule <= new Date())) {
    return { error: "Choose a future date and time to schedule this post." };
  }
  const previous = id ? await prisma.post.findUnique({ where: { id }, select: { id: true, publishedAt: true } }) : null;
  if (id && !previous) return { error: "This post no longer exists. Return to the posts list and refresh." };
  const status = value.status === PostStatus.SCHEDULED && schedule && schedule <= new Date() ? PostStatus.PUBLISHED : value.status;
  const data = {
    title: value.title, slug: value.slug, content: value.content, excerpt: value.excerpt || null,
    featuredImage: value.featuredImage || null, seoTitle: value.seoTitle || null, seoDescription: value.seoDescription || null,
    status, scheduledAt: status === PostStatus.SCHEDULED ? schedule : null,
    publishedAt: status === PostStatus.PUBLISHED ? (previous?.publishedAt ?? new Date()) : null,
  };
  try {
    const tagIds = [...tagsBySlug.values()];
    if (id) {
      await prisma.post.update({
        where: { id },
        data: {
          ...data,
          categories: category ? { set: [{ id: category.id }] } : { set: [] },
          tags: { set: tagIds.map((tagId) => ({ id: tagId })) },
        },
      });
    } else {
      await prisma.post.create({
        data: {
          ...data,
          author: { connect: { id: user.id } },
          categories: category ? { connect: [{ id: category.id }] } : undefined,
          tags: { connect: tagIds.map((tagId) => ({ id: tagId })) },
        },
      });
    }
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return { error: "That URL slug is already in use. Choose another." };
    console.error("Failed to save post", error);
    return { error: "The post could not be saved. Please try again." };
  }
  revalidatePath("/backoffice/posts"); revalidatePath("/posts"); revalidatePath(`/posts/${value.slug}`);
  redirect("/backoffice/posts?saved=1");
}

export async function deletePost(form: FormData) {
  await requireStaff();
  const id = z.string().min(1).parse(form.get("id"));
  const post = await prisma.post.findUnique({ where: { id }, select: { slug: true } });
  if (!post) return;
  try { await prisma.post.delete({ where: { id } }); } catch (error) {
    console.error("Failed to delete post", error);
    redirect("/backoffice/posts?error=delete");
  }
  revalidatePath("/backoffice/posts"); revalidatePath("/posts"); revalidatePath(`/posts/${post.slug}`);
  redirect("/backoffice/posts?deleted=1");
}
