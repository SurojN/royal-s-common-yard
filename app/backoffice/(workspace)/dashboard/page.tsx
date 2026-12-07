import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { PostStatus, SlotStatus } from "@prisma/client";
import { requireStaff } from "@/lib/permissions";
import { getBrandingSettings } from "@/lib/branding";
import { prisma } from "@/lib/db";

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
  const [
    postCount,
    publishedCount,
    draftCount,
    totalSlots,
    availableSlots,
    bookedSlots,
    unavailableSlots,
    upcoming,
  ] = await Promise.all([
    prisma.post.count().catch(() => 0),
    prisma.post
      .count({ where: { status: PostStatus.PUBLISHED } })
      .catch(() => 0),
    prisma.post.count({ where: { status: PostStatus.DRAFT } }).catch(() => 0),
    prisma.timeSlot.count().catch(() => 0),
    prisma.timeSlot
      .count({ where: { status: SlotStatus.AVAILABLE } })
      .catch(() => 0),
    prisma.timeSlot
      .count({ where: { status: SlotStatus.BOOKED } })
      .catch(() => 0),
    prisma.timeSlot
      .count({ where: { status: SlotStatus.UNAVAILABLE } })
      .catch(() => 0),
    prisma.timeSlot
      .findMany({
        where: { date: { gte: new Date() } },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
        take: 5,
        select: { date: true, startTime: true, endTime: true, status: true },
      })
      .catch(() => []),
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
        <h2 className="dashboard-section-title">Availability</h2>
        <div className="stat-grid">
          <Stat label="Total slots" value={totalSlots} />
          <Stat label="Available" value={availableSlots} />
          <Stat label="Booked" value={bookedSlots} />
          <Stat label="Unavailable" value={unavailableSlots} />
        </div>
        <div className="upcoming-heading">
          <h2 className="dashboard-section-title">Upcoming</h2>
          <Link className="underlined-link" href="/backoffice/time-slots">
            Manage slots <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="upcoming-list">
          {upcoming.map((slot, index) => (
            <div key={`${slot.date.toISOString()}-${slot.startTime}-${index}`}>
              <span>
                {slot.date.toLocaleDateString("en", {
                  month: "short",
                  day: "numeric",
                  weekday: "short",
                })}
              </span>
              <span>
                {slot.startTime} – {slot.endTime}
              </span>
              <span className={`slot-status slot-${slot.status.toLowerCase()}`}>
                {slot.status.toLowerCase()}
              </span>
            </div>
          ))}
          {upcoming.length === 0 && (
            <p className="empty-message">No upcoming time slots.</p>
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
        <h2 className="dashboard-section-title">Availability</h2>
        <div className="stat-grid">
          <LoadingStat label="Total slots" />
          <LoadingStat label="Available" />
          <LoadingStat label="Booked" />
          <LoadingStat label="Unavailable" />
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
