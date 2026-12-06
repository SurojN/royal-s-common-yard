import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getBrandingSettings } from "@/lib/branding";
import { getCurrentYear } from "@/lib/date";
import { SiteHeader } from "@/components/site-header";
import { publicPostWhere } from "@/lib/posts";

export const metadata = { title: "Journal" };

export default function PostsPage() {
  return (
    <Suspense fallback={<p className="empty-message">Loading stories…</p>}>
      <PostsContent />
    </Suspense>
  );
}

async function PostsContent() {
  await connection();
  const [brand, currentYear, posts] = await Promise.all([
    getBrandingSettings(),
    getCurrentYear(),
    prisma.post
      .findMany({
        where: publicPostWhere(),
        orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { scheduledAt: { sort: "desc", nulls: "last" } }],
        select: {
          title: true,
          slug: true,
          excerpt: true,
          featuredImage: true,
          publishedAt: true,
          scheduledAt: true,
        },
      })
      .catch(() => []),
  ]);

  return (
    <main className="public-page">
      <SiteHeader businessName={brand.businessName} logo={brand.logo} />
      <section className="public-page-heading">
        <p className="eyebrow">Notes from the yard</p>
        <h1>Journal</h1>
        <p>News, stories, and things worth sharing.</p>
      </section>
      <section className="post-grid">
        {posts.map((post) => (
          <article className="post-preview" key={post.slug}>
            {post.featuredImage && (
              <Image
                src={post.featuredImage}
                alt=""
                width={1000}
                height={760}
                unoptimized
              />
            )}
            <p className="post-date">
              {(post.publishedAt || post.scheduledAt)?.toLocaleDateString("en", {
                dateStyle: "long",
              })}
            </p>
            <h2>
              <Link href={`/posts/${post.slug}`}>{post.title}</Link>
            </h2>
            {post.excerpt && <p>{post.excerpt}</p>}
            <Link className="underlined-link" href={`/posts/${post.slug}`}>
              Read story <span aria-hidden="true">↗</span>
            </Link>
          </article>
        ))}
        {posts.length === 0 && (
          <p className="empty-message">
            There are no published stories just yet.
          </p>
        )}
      </section>
      <PublicFooter
        name={brand.footerBusinessName}
        tagline={brand.tagline}
        year={currentYear}
      />
    </main>
  );
}

function PublicFooter({
  name,
  tagline,
  year,
}: {
  readonly name: string;
  readonly tagline: string;
  readonly year: number;
}) {
  return (
    <footer className="site-footer">
      <Link className="footer-wordmark" href="/">
        {name}
      </Link>
      <p>{tagline}</p>
      <nav>
        <Link href="/">Home</Link>
        <Link href="/availability">Availability</Link>
        <Link href="/contact">Contact</Link>
      </nav>
      <span className="copyright">
        © {year} {name}
      </span>
    </footer>
  );
}
