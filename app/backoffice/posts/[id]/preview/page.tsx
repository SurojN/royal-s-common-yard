import Link from "next/link";
import Image from "next/image";
import {notFound} from "next/navigation";
import {connection} from "next/server";
import {requireStaff} from "@/lib/permissions";
import {prisma} from "@/lib/db";
import {getBrandingSettings} from "@/lib/branding";
import {getCurrentYear} from "@/lib/date";
import {SiteHeader} from "@/components/site-header";
import {PostBody} from "@/components/post-body";
export default async function PostPreviewPage({params}:{params:Promise<{id:string}>}){await connection();await requireStaff();const {id}=await params;const [post,brand,year]=await Promise.all([prisma.post.findUnique({where:{id},include:{categories:true}}),getBrandingSettings(),getCurrentYear()]);if(!post)notFound();return <main className="public-page"><SiteHeader businessName={brand.businessName} logo={brand.logo}/><div className="preview-ribbon">Private preview · {post.status}<Link href={`/backoffice/posts/${post.id}`}>Back to editor ↗</Link></div><article className="article-page"><Link className="underlined-link" href="/backoffice/posts">← Back to posts</Link><p className="post-date">{post.categories[0]?.name||"Journal"}</p><h1>{post.title}</h1>{post.featuredImage&&<Image className="article-image" src={post.featuredImage} alt="" width={1600} height={1000} unoptimized/>}<PostBody content={post.content}/></article><footer className="site-footer"><Link className="footer-wordmark" href="/">{brand.footerBusinessName}</Link><p>{brand.tagline}</p><span className="copyright">© {year} {brand.footerBusinessName}</span></footer></main>}
