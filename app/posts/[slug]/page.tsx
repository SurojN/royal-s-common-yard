import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PostStatus } from "@prisma/client";
import sanitizeHtml from "sanitize-html";
import { prisma } from "@/lib/db";
import { getBrandingSettings } from "@/lib/branding";
import { getCurrentYear } from "@/lib/date";
import { SiteHeader } from "@/components/site-header";

type PostPageProps = { readonly params: Promise<{ slug: string }> };

export async function generateMetadata({
  params,
}: PostPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const post = await prisma.post.findFirst({
    where: {
      slug,
      status: PostStatus.PUBLISHED,
      publishedAt: { lte: new Date() },
    },
    select: { title: true, excerpt: true },
  });
  return post
    ? { title: post.title, description: post.excerpt || undefined }
    : {};
}

export default async function PostPage({ params }: PostPageProps) {
  await connection();
  const [{ slug }, brand, currentYear] = await Promise.all([
    params,
    getBrandingSettings(),
    getCurrentYear(),
  ]);
  const post = await prisma.post
    .findFirst({
      where: {
        slug,
        status: PostStatus.PUBLISHED,
        publishedAt: { lte: new Date() },
      },
    })
    .catch(() => null);
  if (!post) notFound();

  return (
    <main className="public-page">
      <SiteHeader businessName={brand.businessName} logo={brand.logo} />
      <article className="article-page">
        <Link className="underlined-link" href="/posts">
          ← All stories
        </Link>
        <p className="post-date">
          {post.publishedAt?.toLocaleDateString("en", { dateStyle: "long" })}
        </p>
        <h1>{post.title}</h1>
        {post.featuredImage && (
          <Image
            className="article-image"
            src={post.featuredImage}
            alt=""
            width={1600}
            height={1000}
            unoptimized
          />
        )}
        <div
          className="article-content"
          dangerouslySetInnerHTML={{
            __html: sanitizePostContent(post.content),
          }}
        />
      </article>
      <footer className="site-footer">
        <Link className="footer-wordmark" href="/">
          {brand.footerBusinessName}
        </Link>
        <p>{brand.tagline}</p>
        <span className="copyright">
          © {currentYear} {brand.footerBusinessName}
        </span>
      </footer>
    </main>
  );
}

function sanitizePostContent(content: string) {
  return sanitizeHtml(content, {
    allowedTags: [
      "p",
      "br",
      "h2",
      "h3",
      "h4",
      "strong",
      "em",
      "ul",
      "ol",
      "li",
      "blockquote",
      "a",
      "img",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform(
        "a",
        { rel: "noopener noreferrer" },
        true,
      ),
    },
  });
}
