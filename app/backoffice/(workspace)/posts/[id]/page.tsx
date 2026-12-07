import { notFound } from "next/navigation";
import Link from "next/link";
import { connection } from "next/server";
import { requireStaff } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { PostEditor } from "@/app/backoffice/posts/editor";

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  await requireStaff();
  const { id } = await params;
  const [post, categories] = await Promise.all([
    prisma.post.findUnique({
      where: { id },
      include: { categories: true, tags: true },
    }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!post) notFound();

  return (
    <section className="admin-content posts-admin">
      <nav className="admin-breadcrumb">
        <Link href="/backoffice/posts">Posts</Link>
        <span>/</span>
        <span>Edit</span>
      </nav>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">Content management</p>
          <h1>Edit post</h1>
        </div>
      </div>
      <PostEditor post={post} categories={categories} />
    </section>
  );
}
