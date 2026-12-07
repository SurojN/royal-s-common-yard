# Royal's Common Yard

A Next.js App Router application for a public venue website, a protected backoffice, and dynamically calculated appointment availability. Visitors contact the business outside the site; authorized staff configure schedules and manage bookings.

## Architecture

- `app/`: Server-rendered public routes, backoffice routes, and Auth.js handlers.
- `lib/`: Prisma client, cached branding reads, server-side authorization, and the shared scheduling calculator.
- `prisma/`: PostgreSQL schema, initial migration, and idempotent seed script.
- `types/`: Auth.js session role declarations.

PostgreSQL is the source of truth for users, posts, recurring operating hours, schedule exceptions, bookings, manual blocks, booking history, and website settings. Branding is one settings row with independently configurable business, footer, browser-title, and SEO names, public contact links, brand colors, and heading/body fonts. Theme colors are exposed through shared CSS variables across public and backoffice pages. Default-matching labels follow a business rename; deliberate overrides are preserved. Server Actions validate input and authorization, persist changes, then invalidate affected public and backoffice routes.

## Vercel Deployment

1. Link the repository to the Vercel project `royal-s-common-yard` in the `surojns-projects` team.
2. In Vercel Storage, add the Neon Postgres integration and connect it to this project.
3. Configure these project environment variables for Production and Preview:
   - `DATABASE_URL`: pooled Prisma connection string from the Postgres integration (commonly `POSTGRES_PRISMA_URL`).
   - `DATABASE_URL_UNPOOLED`: direct/non-pooling connection string (commonly `POSTGRES_URL_NON_POOLING`) for migrations.
   - `AUTH_SECRET`: a unique random secret for deployed sessions. Do not use the example value `dummyhead` in production.
   - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `BACKOFFICE_NAME`, `BACKOFFICE_EMAIL`, `BACKOFFICE_PASSWORD`.
   - `NEXT_PUBLIC_SITE_URL`: optional canonical URL for the production domain. If omitted, metadata uses Vercel's `VERCEL_URL`.
   - `CRON_SECRET`: a unique random value for the scheduled post publisher.
   - Connect a Vercel Blob store to enable featured image file uploads; its token is provided automatically.
4. Redeploy. Vercel runs `vercel-build`, which generates Prisma Client, applies migrations, creates missing seed accounts, and builds Next.js.

The seed creates these accounts if they do not already exist:

- Admin: `admin@admin.com` / `admin@admin.com`
- Backoffice: `backoffice@admin.com` / `admin`

These are temporary development credentials. Replace them with strong unique passwords in Vercel before exposing the deployment publicly. The seed does not overwrite existing user passwords on subsequent deployments. If Vercel has already built before the database integration and environment variables were configured, trigger a new deployment after adding them.

The seed also creates demo journal posts and December 8–14, 2026 availability in `Asia/Kathmandu`. It creates missing categories and skips existing posts, schedule exceptions, bookings, and blocks instead of overwriting them. Demo bookings have no customer records and are explicitly noted as demo-only; Admins can edit/cancel or delete demo bookings and manage their demo schedule dates in the backoffice.

## Local Setup

Requirements: Node.js 20+, pnpm 10+, and PostgreSQL 14+, or use Vercel CLI to pull the project's environment variables.

1. Copy `.env.example` to `.env`, then set the pooled and direct database URLs and account variables.
2. Install packages with `pnpm install`.
3. Generate the client, apply migrations, and seed:

   ```sh
   pnpm db:generate
   pnpm exec prisma migrate deploy
   pnpm db:seed
   ```

4. Start Next.js with `pnpm dev` and open `http://localhost:3000`.

The `.env.example` credentials are for local testing only. Keep `.env` out of source control.

## Environment

- `DATABASE_URL`: PostgreSQL connection string.
- `DATABASE_URL_UNPOOLED`: direct PostgreSQL connection string for Prisma migrations.
- `AUTH_SECRET`: random secret used to sign Auth.js sessions (`dummyhead` is only a local placeholder).
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`: initial administrator identity used by the seed.
- `BACKOFFICE_NAME`, `BACKOFFICE_EMAIL`, `BACKOFFICE_PASSWORD`: initial backoffice identity used by the seed.
- `NEXT_PUBLIC_SITE_URL`: canonical site origin used in generated metadata; defaults to `http://localhost:3000`.
- `CRON_SECRET`: secret used to authenticate scheduled-post publication requests.
- `BLOB_READ_WRITE_TOKEN`: optional Vercel Blob token for featured image uploads; provision through the Vercel Blob integration.

## Routes

Public: `/`, `/posts`, `/posts/[slug]`, `/availability`, `/contact`.

Backoffice: `/backoffice/login`, `/backoffice/dashboard`, `/backoffice/posts`, `/backoffice/bookings`, `/backoffice/settings/operating-hours`, `/backoffice/settings/special-dates`, `/backoffice/settings/branding`. The legacy `/backoffice/time-slots` route redirects to bookings.

The public availability view derives open ranges from recurring hours, date exceptions, breaks, confirmed bookings, buffers, and manual blocks. It exposes only date, time, and status. Visitors cannot book or pay through the site; they must contact the business. Internal booking notes and account details are not part of public queries.

## Scheduling

The weekly operating-hours editor is Admin-only; all seven weekdays are closed until configured. Each weekday supports opening/closing times and multiple breaks. Scheduling rules include the business timezone, default/minimum/maximum booking durations, duration increments, and a buffer between bookings. Date exceptions replace recurring hours for a specific date and can close a date or define custom hours and breaks. Staff add confirmed bookings or manually block a period from `/backoffice/bookings`.

Availability is calculated server-side and is never persisted as generated time slots. Every booking or schedule mutation is validated inside a transaction under a PostgreSQL advisory lock so concurrent backoffice changes cannot overlap. Existing bookings are not moved or deleted when hours change; a schedule edit that conflicts with confirmed bookings is rejected with the affected dates. Cancelling a booking releases its period. The public page shows weekly or monthly date ranges and never reveals internal notes.

The `20261207120000_dynamic_scheduling` migration retains the legacy `TimeSlot` and `SlotStatusHistory` tables. It copies booked rows to confirmed bookings, unavailable rows to manual blocks, and carries legacy date windows and gaps into date exceptions and breaks. Existing records remain available for historical reference; the new public and backoffice availability flows use the dynamic scheduling models.

## Branding

Sign in as an Admin and open `/backoffice/settings/branding`. The public header, footer, page-title template, Open Graph site name, favicon metadata, theme colors/fonts, hero copy, and configured contact/social links read from the database-backed settings. The initial theme uses Midnight Burgundy, Burnt Copper, Dusty Blush, Soft Porcelain, Deep Ink, Playfair Display, and Inter. Saving branding expires the tagged cache and revalidates the public and backoffice layouts. Set new logo/favicon values to same-origin paths or absolute HTTPS URLs.

## Development Checks

```sh
pnpm exec prisma validate
pnpm exec tsc --noEmit
pnpm lint
pnpm test
pnpm build
```

For schema changes, update `prisma/schema.prisma`, generate a migration with Prisma, check it in, and apply it with `prisma migrate deploy` during deployment. Keep database and Auth.js secrets in Vercel's Environment Variables, not in Git.

## Posts and media

Staff can create, edit, preview, schedule, archive, and delete posts at `/backoffice/posts`. Public journal pages show published posts and make scheduled posts public at their exact scheduled time. The daily Vercel cron reconciles due posts to `PUBLISHED`; Hobby cron timing can vary within the configured hour, so public visibility does not depend on the cron firing promptly. The cron is scheduled for the 18:00 UTC hour (around midnight in Asia/Kathmandu). Set `CRON_SECRET` as a Vercel environment variable so the route only accepts authenticated cron requests. Apply the posts migration with `pnpm exec prisma migrate deploy` before deploying the updated application.

Featured images can be pasted as public HTTPS URLs or uploaded to Vercel Blob. Connect a Blob store to the Vercel project to provide `BLOB_READ_WRITE_TOKEN`; without it, URL-based images still work and the upload UI reports that storage needs configuration. Uploads accept JPEG, PNG, WebP, and GIF files up to 4 MB.

Posts also support categories (which staff can create while editing), comma-separated tags, excerpts, and SEO title/description. Unpublished posts are available only through the staff-authenticated preview route.
