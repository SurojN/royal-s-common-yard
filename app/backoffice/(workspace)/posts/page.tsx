import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { connection } from "next/server";
import { PostStatus } from "@prisma/client";
import { requireStaff } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { DeletePostButton } from "@/app/backoffice/posts/delete-button";

const statuses = Object.values(PostStatus);

type Params = {
  q?: string;
  status?: string;
  category?: string;
  sort?: string;
  page?: string;
  saved?: string;
  deleted?: string;
  error?: string;
};

type PostsPageProps = {
  searchParams: Promise<Params>;
};

export default function PostsPage({ searchParams }: PostsPageProps) {
  return (
    <Suspense fallback={<PostsFallback />}>
      <PostsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PostsContent({ searchParams }: PostsPageProps) {
  await connection();
  await requireStaff();
  const p = await searchParams;
  const page = Math.max(1, Math.floor(Number(p.page) || 1));
  const status = statuses.find((item) => item === p.status);
  const where = {
    ...(p.q ? { title: { contains: p.q, mode: "insensitive" as const } } : {}),
    ...(status ? { status } : {}),
    ...(p.category ? { categories: { some: { id: p.category } } } : {}),
  };
  const orderBy =
    p.sort === "oldest"
      ? { createdAt: "asc" as const }
      : p.sort === "updated"
        ? { updatedAt: "desc" as const }
        : { createdAt: "desc" as const };
  const [
    posts,
    total,
    all,
    published,
    drafts,
    scheduled,
    categories,
  ] = await Promise.all([
    prisma.post.findMany({
      where,
      include: { categories: true, author: true },
      orderBy,
      skip: (page - 1) * 15,
      take: 15,
    }),
    prisma.post.count({ where }),
    prisma.post.count(),
    prisma.post.count({ where: { status: PostStatus.PUBLISHED } }),
    prisma.post.count({ where: { status: PostStatus.DRAFT } }),
    prisma.post.count({ where: { status: PostStatus.SCHEDULED } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  const maxPage = Math.max(1, Math.ceil(total / 15));
  const query = new URLSearchParams();
  if (p.q) query.set("q", p.q);
  if (p.status) query.set("status", p.status);
  if (p.category) query.set("category", p.category);
  if (p.sort) query.set("sort", p.sort);

  return (
    <section className="dashboard-main posts-admin">
        <nav className="admin-breadcrumb">
          <Link href="/backoffice/dashboard">Backoffice</Link>
          <span>/</span>
          <span>Posts</span>
        </nav>
        <div className="admin-heading">
          <div>
            <p className="eyebrow">Content management</p>
            <h1>Posts</h1>
          </div>
          <Link className="button button-dark" href="/backoffice/posts/new">
            Add New Post <span>＋</span>
          </Link>
        </div>
      {p.saved && (
        <p className="form-success" role="status">
          Post saved successfully.
        </p>
      )}
      {p.deleted && (
        <p className="form-success" role="status">
          Post deleted.
        </p>
      )}
      {p.error === "delete" && (
        <p className="form-error" role="alert">
          The post could not be deleted. Please try again.
        </p>
      )}
      <div className="stat-grid post-stats">
        <Stat label="Total posts" value={all} />
        <Stat label="Published" value={published} />
        <Stat label="Drafts" value={drafts} />
        <Stat label="Scheduled" value={scheduled} />
      </div>
      <form className="post-filters">
        <input name="q" placeholder="Search titles…" defaultValue={p.q} />
        <select name="status" defaultValue={p.status || ""}>
          <option value="">All statuses</option>
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item.toLowerCase()}
            </option>
          ))}
        </select>
        <select name="category" defaultValue={p.category || ""}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <select name="sort" defaultValue={p.sort || "newest"}>
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="updated">Recently updated</option>
        </select>
        <button className="button button-dark">Filter</button>
      </form>
      <div className="post-table">
        <div className="post-table-head">
          <span>Post</span>
          <span>Category</span>
          <span>Author</span>
          <span>Status</span>
          <span>Updated</span>
          <span>Published</span>
          <span>Actions</span>
        </div>
        {posts.map((post) => (
          <div className="post-table-row" key={post.id}>
            <div className="post-title-cell">
              {post.featuredImage ? (
                <Image
                  src={post.featuredImage}
                  alt=""
                  width={96}
                  height={84}
                  unoptimized
                />
              ) : (
                <span className="post-thumb-placeholder">RCY</span>
              )}
              <div>
                <strong>{post.title}</strong>
                <small>/posts/{post.slug}</small>
              </div>
            </div>
            <span>{post.categories[0]?.name || "—"}</span>
            <span>{post.author.name}</span>
            <span className={`post-status status-${post.status.toLowerCase()}`}>
              {post.status.toLowerCase()}
            </span>
            <span>{post.updatedAt.toLocaleDateString()}</span>
            <span>{post.publishedAt?.toLocaleDateString() || "—"}</span>
            <div className="post-actions">
              <Link href={`/backoffice/posts/${post.id}`}>Edit</Link>
              <Link
                href={
                  post.status === "PUBLISHED"
                    ? `/posts/${post.slug}`
                    : `/backoffice/posts/${post.id}/preview`
                }
                target="_blank"
                rel="noreferrer"
              >
                Preview
              </Link>
              <DeletePostButton id={post.id} />
            </div>
          </div>
        ))}
        {posts.length === 0 && (
          <p className="empty-message post-empty">
            No posts match your filters. Add a post to get started.
          </p>
        )}
      </div>
      <div className="post-pagination">
        <span>
          {total} posts · page {page} of {maxPage}
        </span>
        <div>
          {page > 1 && (
            <Link href={`?${query.toString()}&page=${page - 1}`}>
              ← Previous
            </Link>
          )}
          {page < maxPage && (
            <Link href={`?${query.toString()}&page=${page + 1}`}>
              Next →
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function PostsFallback() {
  return (
    <section aria-busy="true" className="dashboard-main posts-admin">
        <nav className="admin-breadcrumb">
          <Link href="/backoffice/dashboard">Backoffice</Link>
          <span>/</span>
          <span>Posts</span>
        </nav>
        <div className="admin-heading">
          <div>
            <p className="eyebrow">Content management</p>
            <h1>Posts</h1>
          </div>
          <Link className="button button-dark" href="/backoffice/posts/new">
            Add New Post <span>＋</span>
          </Link>
        </div>
        <div className="stat-grid post-stats">
          <LoadingStat label="Total posts" />
          <LoadingStat label="Published" />
          <LoadingStat label="Drafts" />
          <LoadingStat label="Scheduled" />
        </div>
        <div className="post-table">
          <div className="post-table-head">
            <span>Post</span>
            <span>Category</span>
            <span>Author</span>
            <span>Status</span>
            <span>Updated</span>
            <span>Published</span>
            <span>Actions</span>
          </div>
          <div className="post-table-row posts-loading-row">
            <span>Loading posts and filters…</span>
          </div>
        </div>
    </section>
  );
}

function LoadingStat({ label }: { readonly label: string }) {
  return (
    <div className="stat-item">
      <span>{label}</span>
      <strong>—</strong>
    </div>
  );
}

function Stat({ label, value }: { readonly label: string; readonly value: number }) {
  return (
    <div className="stat-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
