import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { UserRole } from "@prisma/client";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import {
  saveOperatingDayAction,
  saveSchedulingSettingsAction,
} from "@/app/backoffice/scheduling/actions";

const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export default function OperatingHoursPage() {
  return (
    <Suspense fallback={<OperatingHoursFallback />}>
      <OperatingHoursContent />
    </Suspense>
  );
}

async function OperatingHoursContent() {
  await connection();
  await requireRole(UserRole.ADMIN);
  const [hours, settings] = await Promise.all([
    prisma.operatingHours.findMany({
      include: { breaks: { orderBy: { startTime: "asc" } } },
      orderBy: { dayOfWeek: "asc" },
    }),
    prisma.schedulingSettings.findUniqueOrThrow({ where: { id: "main" } }),
  ]);
  const hoursByDay = new Map(hours.map((day) => [day.dayOfWeek, day]));

  return (
    <section className="admin-content scheduling-content">
      <nav className="admin-breadcrumb" aria-label="Breadcrumb">
        <Link href="/backoffice/dashboard">Backoffice</Link>
        <span>/</span>
        <span>Operating hours</span>
      </nav>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">Scheduling settings</p>
          <h1>Operating hours</h1>
        </div>
        <Link className="admin-exit" href="/backoffice/settings/special-dates">
          Special dates ↗
        </Link>
      </div>
      <p className="admin-intro">
        Set the recurring weekly schedule. All days start closed; date-specific
        exceptions can open or close individual dates.
      </p>

      <form action={saveSchedulingSettingsAction} className="scheduling-card">
        <h2>Booking rules</h2>
        <div className="scheduling-fields">
          <label className="form-field">
            <span>Business timezone</span>
            <input
              defaultValue={settings.timezone}
              name="timezone"
              required
            />
          </label>
          <label className="form-field">
            <span>Default duration (minutes)</span>
            <input
              defaultValue={settings.defaultDuration}
              min="1"
              name="defaultDuration"
              required
              type="number"
            />
          </label>
          <label className="form-field">
            <span>Minimum duration</span>
            <input
              defaultValue={settings.minimumDuration}
              min="1"
              name="minimumDuration"
              required
              type="number"
            />
          </label>
          <label className="form-field">
            <span>Maximum duration</span>
            <input
              defaultValue={settings.maximumDuration}
              min="1"
              name="maximumDuration"
              required
              type="number"
            />
          </label>
          <label className="form-field">
            <span>Duration increment</span>
            <input
              defaultValue={settings.durationIncrement}
              min="1"
              name="durationIncrement"
              required
              type="number"
            />
          </label>
          <label className="form-field">
            <span>Buffer between bookings (minutes)</span>
            <input
              defaultValue={settings.bufferMinutes}
              min="0"
              name="bufferMinutes"
              required
              type="number"
            />
          </label>
        </div>
        <button className="button button-dark" type="submit">
          Save booking rules
        </button>
      </form>

      <div className="scheduling-day-list">
        {weekdays.map((weekday, dayOfWeek) => {
          const day = hoursByDay.get(dayOfWeek);
          return (
            <form
              action={saveOperatingDayAction}
              className="scheduling-card scheduling-day"
              key={weekday}
            >
              <input name="dayOfWeek" type="hidden" value={dayOfWeek} />
              <div className="scheduling-day-title">
                <h2>{weekday}</h2>
                <label className="check-field">
                  <input
                    defaultChecked={day?.isOpen ?? false}
                    name="isOpen"
                    type="checkbox"
                  />
                  <span>Open</span>
                </label>
              </div>
              <div className="scheduling-fields">
                <label className="form-field">
                  <span>Opens</span>
                  <input
                    defaultValue={day?.openingTime ?? ""}
                    name="openingTime"
                    type="time"
                  />
                </label>
                <label className="form-field">
                  <span>Closes</span>
                  <input
                    defaultValue={day?.closingTime ?? ""}
                    name="closingTime"
                    type="time"
                  />
                </label>
                <label className="form-field scheduling-field-wide">
                  <span>Breaks (one HH:mm-HH:mm range per line)</span>
                  <textarea
                    defaultValue={day?.breaks
                      .map((period) => `${period.startTime}-${period.endTime}`)
                      .join("\n")}
                    name="breaks"
                    rows={2}
                  />
                </label>
              </div>
              <button className="button button-dark" type="submit">
                Save {weekday}
              </button>
            </form>
          );
        })}
      </div>
    </section>
  );
}

function OperatingHoursFallback() {
  return (
    <section aria-busy="true" className="admin-content">
      <p className="eyebrow">Scheduling settings</p>
      <h1>Operating hours</h1>
      <p className="admin-intro">Loading weekly schedule…</p>
    </section>
  );
}
