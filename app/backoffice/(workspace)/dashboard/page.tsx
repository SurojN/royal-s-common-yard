import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { BookingStatus, PostStatus } from "@prisma/client";
import { requireStaff } from "@/lib/permissions";
import { getBrandingSettings } from "@/lib/branding";
import { prisma } from "@/lib/db";
import { getBusinessDate, parseScheduleDate } from "@/lib/scheduling";

export default async function DashboardPage() {
  const brand = await getBrandingSettings();

  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardContent businessName={brand.businessName} />
    </Suspense>
  );
}

async function DashboardContent({
  businessName,
}: {
  readonly businessName: string;
}) {
  await connection();
  const user = await requireStaff();
  const businessToday = parseScheduleDate(await getBusinessDate());
  const [
    postCount,
    publishedCount,
    draftCount,
    totalBookings,
    confirmedBookings,
    cancelledBookings,
    openDays,
    upcoming,
  ] = await Promise.all([
    prisma.post.count(),
    prisma.post.count({ where: { status: PostStatus.PUBLISHED } }),
    prisma.post.count({ where: { status: PostStatus.DRAFT } }),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: BookingStatus.CONFIRMED } }),
    prisma.booking.count({ where: { status: BookingStatus.CANCELLED } }),
    prisma.operatingHours.count({ where: { isOpen: true } }),
    prisma.booking
      .findMany({
        where: {
          date: { gte: businessToday },
          status: BookingStatus.CONFIRMED,
        },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
        take: 5,
        select: { date: true, startTime: true, endTime: true },
      }),
  ]);

  return (
    <section className="dashboard-main">
        <div className="admin-heading dashboard-heading">
          <div>
            <p className="eyebrow">Your workspace</p>
            <h1>Good to see you, {user.name?.split(" ")[0] || "there"}.</h1>
            <p className="dashboard-subtitle">
              Here is the latest from {businessName}.
            </p>
          </div>
          <div className="admin-user">
            {user.name || user.email}
            <span>{user.role}</span>
          </div>
        </div>
        <h2 className="dashboard-section-title">Content</h2>
        <div className="stat-grid">
          <Stat label="Total posts" value={postCount} />
          <Stat label="Published" value={publishedCount} />
          <Stat label="Drafts" value={draftCount} />
        </div>
        <h2 className="dashboard-section-title">Scheduling</h2>
        <div className="stat-grid">
          <Stat label="Total bookings" value={totalBookings} />
          <Stat label="Confirmed" value={confirmedBookings} />
          <Stat label="Cancelled" value={cancelledBookings} />
          <Stat label="Open weekdays" value={openDays} />
        </div>
        <div className="upcoming-heading">
          <h2 className="dashboard-section-title">Upcoming</h2>
          <Link className="underlined-link" href="/backoffice/bookings">
            Manage bookings <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="upcoming-list">
          {upcoming.map((booking) => (
            <div key={booking.date.toISOString() + booking.startTime}>
              <span>
                {booking.date.toLocaleDateString("en", {
                  month: "short",
                  day: "numeric",
                  weekday: "short",
                  timeZone: "UTC",
                })}
              </span>
              <span>
                {booking.startTime} – {booking.endTime}
              </span>
              <span className="slot-status slot-booked">confirmed</span>
            </div>
          ))}
          {upcoming.length === 0 && (
            <p className="empty-message">No upcoming bookings.</p>
          )}
        </div>
    </section>
  );
}

function DashboardFallback() {
  return (
    <section aria-busy="true" className="dashboard-main">
        <p className="eyebrow">Your workspace</p>
        <h1>Good to see you…</h1>
        <p className="dashboard-subtitle">Loading workspace activity…</p>
        <h2 className="dashboard-section-title">Content</h2>
        <div className="stat-grid">
          <LoadingStat label="Total posts" />
          <LoadingStat label="Published" />
          <LoadingStat label="Drafts" />
        </div>
        <h2 className="dashboard-section-title">Scheduling</h2>
        <div className="stat-grid">
          <LoadingStat label="Total bookings" />
          <LoadingStat label="Confirmed" />
          <LoadingStat label="Cancelled" />
          <LoadingStat label="Open weekdays" />
        </div>
        <div className="upcoming-heading">
          <h2 className="dashboard-section-title">Upcoming</h2>
        </div>
        <div className="upcoming-list">
          <div>
            <span>Loading upcoming dates…</span>
            <span />
            <span />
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

function Stat({
  label,
  value,
}: {
  readonly label: string;
  readonly value: number;
}) {
  return (
    <div className="stat-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
