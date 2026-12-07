import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { UserRole } from "@prisma/client";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { formatDateInTimezone, parseScheduleDate } from "@/lib/scheduling";
import {
  deleteScheduleExceptionAction,
  saveScheduleExceptionAction,
} from "@/app/backoffice/scheduling/actions";

export default function SpecialDatesPage() {
  return (
    <Suspense fallback={<SpecialDatesFallback />}>
      <SpecialDatesContent />
    </Suspense>
  );
}

async function SpecialDatesContent() {
  await connection();
  await requireRole(UserRole.ADMIN);
  const settings = await prisma.schedulingSettings.findUniqueOrThrow({
    where: { id: "main" },
  });
  const businessToday = formatDateInTimezone(new Date(), settings.timezone);
  const exceptions = await prisma.scheduleException.findMany({
    where: { date: { gte: parseScheduleDate(businessToday) } },
    include: { breaks: { orderBy: { startTime: "asc" } } },
    orderBy: { date: "asc" },
    take: 100,
  });

  return (
    <section className="admin-content scheduling-content">
      <nav className="admin-breadcrumb" aria-label="Breadcrumb">
        <Link href="/backoffice/dashboard">Backoffice</Link>
        <span>/</span>
        <Link href="/backoffice/settings/operating-hours">Operating hours</Link>
        <span>/</span>
        <span>Special dates</span>
      </nav>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">Scheduling settings</p>
          <h1>Special dates</h1>
        </div>
        <Link className="admin-exit" href="/backoffice/settings/operating-hours">
          Weekly hours ↗
        </Link>
      </div>
      <p className="admin-intro">
        A special date replaces the recurring hours for that date. Existing
        bookings are preserved; conflicting changes are rejected.
      </p>
      <form action={saveScheduleExceptionAction} className="scheduling-card">
        <h2>Add or update a date</h2>
        <div className="scheduling-fields">
          <label className="form-field">
            <span>Date</span>
            <input
              min={businessToday}
              name="date"
              required
              type="date"
            />
          </label>
          <label className="check-field">
            <input name="isClosed" type="checkbox" />
            <span>Closed all day</span>
          </label>
          <label className="form-field">
            <span>Opens</span>
            <input name="openingTime" type="time" />
          </label>
          <label className="form-field">
            <span>Closes</span>
            <input name="closingTime" type="time" />
          </label>
          <label className="form-field">
            <span>Breaks (one HH:mm-HH:mm range per line)</span>
            <textarea name="breaks" rows={2} />
          </label>
          <label className="form-field">
            <span>Admin note</span>
            <input maxLength={500} name="note" />
          </label>
        </div>
        <button className="button button-dark" type="submit">
          Save special date
        </button>
      </form>

      <div className="scheduling-card">
        <h2>Upcoming exceptions</h2>
        {exceptions.length === 0 ? (
          <p className="empty-message">No upcoming special dates.</p>
        ) : (
          <div className="scheduling-record-list">
            {exceptions.map((exception) => (
              <div className="scheduling-record" key={exception.id}>
                <div>
                  <strong>
                    {exception.date.toLocaleDateString("en", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                      timeZone: "UTC",
                    })}
                  </strong>
                  <span>
                    {exception.isClosed
                      ? "Closed"
                      : `${exception.customOpeningTime} – ${exception.customClosingTime}`}
                  </span>
                  {exception.note && <small>{exception.note}</small>}
                </div>
                <form action={deleteScheduleExceptionAction}>
                  <input
                    name="exceptionId"
                    type="hidden"
                    value={exception.id}
                  />
                  <button className="button-outline" type="submit">
                    Remove
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function SpecialDatesFallback() {
  return (
    <section aria-busy="true" className="admin-content">
      <p className="eyebrow">Scheduling settings</p>
      <h1>Special dates</h1>
      <p className="admin-intro">Loading date exceptions…</p>
    </section>
  );
}
