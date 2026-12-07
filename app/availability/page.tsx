import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getBrandingSettings } from "@/lib/branding";
import { getCurrentYear } from "@/lib/date";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import {
  formatDateInTimezone,
  getAvailabilityRange,
  parseScheduleDate,
} from "@/lib/scheduling";
import type { AvailabilityResult } from "@/lib/scheduling-core";
import { z } from "zod";

export const metadata = { title: "Availability" };

type AvailabilityParams = Promise<{ start?: string; view?: string }>;

export default function AvailabilityPage({
  searchParams,
}: {
  readonly searchParams: AvailabilityParams;
}) {
  return (
    <Suspense fallback={<AvailabilityFallback />}>
      <AvailabilityContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AvailabilityContent({
  searchParams,
}: {
  readonly searchParams: AvailabilityParams;
}) {
  await connection();
  const params = await searchParams;
  const [brand, currentYear, schedulingSettings] = await Promise.all([
    getBrandingSettings(),
    getCurrentYear(),
    prisma.schedulingSettings.findUniqueOrThrow({ where: { id: "main" } }),
  ]);
  const view = params.view === "month" ? "month" : "week";
  const today = formatDateInTimezone(new Date(), schedulingSettings.timezone);
  let startDate = today;
  const parsedStart = z.iso.date().safeParse(params.start);
  if (parsedStart.success) {
    startDate = parseScheduleDate(parsedStart.data).toISOString().slice(0, 10);
  }
  if (view === "month") startDate = `${startDate.slice(0, 7)}-01`;
  const dayCount =
    view === "month"
      ? new Date(
          Date.UTC(
            Number(startDate.slice(0, 4)),
            Number(startDate.slice(5, 7)),
            0,
          ),
        ).getUTCDate()
      : 7;
  const availability = await getAvailabilityRange(startDate, dayCount);
  const previousDate =
    view === "month" ? shiftMonth(startDate, -1) : shiftDate(startDate, -7);
  const nextDate =
    view === "month" ? shiftMonth(startDate, 1) : shiftDate(startDate, 7);

  return (
    <main className="public-page">
      <SiteHeader businessName={brand.businessName} logo={brand.logo} />
      <section className="public-page-heading">
        <p className="eyebrow">Make a day of it</p>
        <h1>Availability</h1>
        <p>Browse upcoming times and contact us to discuss a visit.</p>
        <div className="status-legend">
          <span className="legend-entry">
            <i aria-hidden="true" className="available-dot" />
            <span>Available</span>
          </span>
          <span className="legend-entry">
            <i aria-hidden="true" className="booked-dot" />
            <span>Booked</span>
          </span>
          <span className="legend-entry">
            <i aria-hidden="true" className="unavailable-dot" />
            <span>Unavailable</span>
          </span>
        </div>
      </section>
      <section aria-label="Availability calendar" className="availability-calendar">
        <nav className="availability-navigation" aria-label="Availability dates">
          <div className="availability-view-switch">
            <Link
              aria-current={view === "week" ? "page" : undefined}
              href={`/availability?view=week&start=${view === "month" ? today : startDate}`}
            >
              Week
            </Link>
            <Link
              aria-current={view === "month" ? "page" : undefined}
              href={`/availability?view=month&start=${startDate}`}
            >
              Month
            </Link>
          </div>
          <div className="availability-date-controls">
            <Link href={`/availability?view=${view}&start=${previousDate}`}>
              ← Previous
            </Link>
            <strong>
              {view === "month"
                ? new Date(`${startDate}T12:00:00Z`).toLocaleDateString("en", {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  })
                : `${availability[0]?.date ?? startDate} – ${availability.at(-1)?.date ?? startDate}`}
            </strong>
            <Link href={`/availability?view=${view}&start=${nextDate}`}>
              Next →
            </Link>
          </div>
        </nav>
        <div className="availability-list">
        {availability.map((day: AvailabilityResult) => (
          <section className="availability-day" key={day.date}>
            <h2>
              {new Date(`${day.date}T12:00:00Z`).toLocaleDateString("en", {
                weekday: "long",
                month: "long",
                day: "numeric",
                timeZone: "UTC",
              })}
            </h2>
            {day.isOpen ? (
              <p className="availability-hours">
                Open {day.openingTime}–{day.closingTime}
              </p>
            ) : (
              <p className="availability-hours">Closed</p>
            )}
            <div className="availability-times">
              {day.periods.map((period, index) => (
                <div
                  className="availability-slot"
                  key={`${period.startTime}-${period.endTime}-${index}`}
                >
                  <span>{period.startTime} – {period.endTime}</span>
                  <span
                    className={`slot-status slot-${period.status === "BREAK" ? "unavailable" : period.status.toLowerCase()}`}
                  >
                    {period.status === "BREAK"
                      ? "Break"
                      : period.status.toLowerCase()}
                  </span>
                </div>
              ))}
              {day.isOpen && day.periods.length === 0 && (
                <p className="empty-message">No availability on this date.</p>
              )}
            </div>
          </section>
        ))}
        </div>
      </section>
      <section className="contact-band">
        <p>Found a time that works?</p>
        <Link className="button button-dark" href="/contact">
          Contact us to enquire <span aria-hidden="true">↗</span>
        </Link>
      </section>
      <SiteFooter
        businessName={brand.footerBusinessName}
        tagline={brand.tagline}
        year={currentYear}
        contactPhone={brand.contactPhone}
        whatsappNumber={brand.whatsappNumber}
        instagramUrl={brand.instagramUrl}
        facebookUrl={brand.facebookUrl}
      />
    </main>
  );
}

function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function shiftMonth(value: string, months: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCMonth(date.getUTCMonth() + months, 1);
  return date.toISOString().slice(0, 10);
}

function AvailabilityFallback() {
  return (
    <main className="public-page">
      <section className="public-page-heading">
        <p className="eyebrow">Make a day of it</p>
        <h1>Availability</h1>
        <p>Loading upcoming times…</p>
      </section>
      <section aria-busy="true" className="availability-list">
        <div className="availability-day">
          <h2>Loading availability…</h2>
        </div>
      </section>
    </main>
  );
}
