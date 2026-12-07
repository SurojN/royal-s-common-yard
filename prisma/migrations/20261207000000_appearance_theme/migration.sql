ALTER TABLE "WebsiteSettings"
  ADD COLUMN "primaryColor" TEXT NOT NULL DEFAULT '#351923',
  ADD COLUMN "secondaryColor" TEXT NOT NULL DEFAULT '#B87355',
  ADD COLUMN "accentColor" TEXT NOT NULL DEFAULT '#D9B9B1',
  ADD COLUMN "backgroundColor" TEXT NOT NULL DEFAULT '#F5F0EB',
  ADD COLUMN "textColor" TEXT NOT NULL DEFAULT '#211B1C',
  ADD COLUMN "headingFont" TEXT NOT NULL DEFAULT 'playfair',
  ADD COLUMN "bodyFont" TEXT NOT NULL DEFAULT 'inter';

ALTER TABLE "WebsiteSettings"
  ALTER COLUMN "heroTitle" SET DEFAULT 'Make time for something extraordinary.';

UPDATE "WebsiteSettings"
SET "heroTitle" = 'Make time for something extraordinary.'
WHERE "heroTitle" = 'A little more room for what matters';

UPDATE "WebsiteSettings"
SET "heroDescription" = 'Discover our space, explore what''s happening and find your perfect time.'
WHERE "heroDescription" = ''
   OR "heroDescription" = 'An open-air setting for unhurried afternoons, meaningful celebrations, and time together.';
