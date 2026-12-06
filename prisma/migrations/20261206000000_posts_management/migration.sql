ALTER TYPE "PostStatus" ADD VALUE IF NOT EXISTS 'SCHEDULED';
ALTER TYPE "PostStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';
ALTER TABLE "Post" ADD COLUMN "scheduledAt" TIMESTAMP(3);
ALTER TABLE "Post" ADD COLUMN "seoTitle" TEXT;
ALTER TABLE "Post" ADD COLUMN "seoDescription" TEXT;
CREATE INDEX "Post_status_scheduledAt_idx" ON "Post"("status", "scheduledAt");
