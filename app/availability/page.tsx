import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getBrandingSettings } from "@/lib/branding";
import { getCurrentYear } from "@/lib/date";
import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Availability" };

export default function AvailabilityPage() {
  return (
    <Suspense fallback={<AvailabilityFallback />}>
      <AvailabilityContent />
    </Suspense>
  );
}

async function AvailabilityContent() {
  await connection();
  const [brand, currentYear, slots] = await Promise.all([
    getBrandingSettings(),
    getCurrentYear(),
    prisma.timeSlot
      .findMany({
        where: {
          date: { gte: new Date(new Date().toISOString().slice(0, 10)) },
        },
        orderBy: [{ date: "asc" }, { startTime: "asc" }],
        select: {
          id: true,
          date: true,
          startTime: true,
          endTime: true,
          status: true,
        },
        take: 100,
      })
      .catch(() => []),
  ]);
  const groupedSlots = Map.groupBy(slots, (slot) =>
    slot.date.toISOString().slice(0, 10),
  );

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
      <section className="availability-list">
        {[...groupedSlots.entries()].map(([date, dailySlots]) => (
          <section className="availability-day" key={date}>
            <h2>
              {new Date(`${date}T12:00:00`).toLocaleDateString("en", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </h2>
            <div className="availability-times">
              {dailySlots.map((slot) => (
                <div className="availability-slot" key={slot.id}>
                  <span>
                    {slot.startTime} – {slot.endTime}
                  </span>
                  <span
                    className={`slot-status slot-${slot.status.toLowerCase()}`}
                  >
                    {slot.status.toLowerCase()}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ))}
        {groupedSlots.size === 0 && (
          <p className="empty-message">
            Availability is being updated. Please get in touch for upcoming
            dates.
          </p>
        )}
      </section>
      <section className="contact-band">
        <p>Found a time that works?</p>
        <Link className="button button-dark" href="/contact">
          Contact us to enquire <span aria-hidden="true">↗</span>
        </Link>
      </section>
      <footer className="site-footer">
        <Link className="footer-wordmark" href="/">
          {brand.footerBusinessName}
        </Link>
        <p>{brand.tagline}</p>
        <nav>
          <Link href="/posts">Journal</Link>
          <Link href="/contact">Contact</Link>
        </nav>
        <span className="copyright">
          © {currentYear} {brand.footerBusinessName}
        </span>
      </footer>
    </main>
  );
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
        <div className="availability-day" />
      </section>
    </main>
  );
}
