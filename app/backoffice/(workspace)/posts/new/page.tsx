import Link from "next/link";
import { connection } from "next/server";
import { requireStaff } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { PostEditor } from "@/app/backoffice/posts/editor";

export default async function NewPostPage() {
  await connection();
  await requireStaff();
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
  });

  return (
    <section className="admin-content posts-admin">
      <nav className="admin-breadcrumb">
        <Link href="/backoffice/posts">Posts</Link>
        <span>/</span>
        <span>New post</span>
      </nav>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">Content management</p>
          <h1>New post</h1>
        </div>
      </div>
      <PostEditor categories={categories} />
    </section>
  );
}
