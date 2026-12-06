import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { auth } from "@/auth";

const allowed = new Map([["image/jpeg","jpg"],["image/png","png"],["image/webp","webp"],["image/gif","gif"]]);
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to upload an image." }, { status: 401 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image file." }, { status: 400 });
  const extension = allowed.get(file.type);
  if (!extension) return NextResponse.json({ error: "Use a JPEG, PNG, WebP, or GIF image." }, { status: 415 });
  if (file.size < 1 || file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "Images must be 4 MB or smaller." }, { status: 413 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: "Image storage is not configured. Add a Vercel Blob store to enable uploads." }, { status: 503 });
  try {
    const blob = await put(`post-images/${randomUUID()}.${extension}`, file, { access: "public", addRandomSuffix: false, contentType: file.type });
    return NextResponse.json({ url: blob.url });
  } catch (error) {
    console.error("Post image upload failed", error);
    return NextResponse.json({ error: "The image could not be uploaded. Try again." }, { status: 502 });
  }
}
