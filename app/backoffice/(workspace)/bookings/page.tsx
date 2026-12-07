import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { BookingStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import {
  cancelBookingAction,
  createAvailabilityBlockAction,
  createBookingAction,
  deleteAvailabilityBlockAction,
  deleteDemoBookingAction,
  updateBookingAction,
} from "@/app/backoffice/scheduling/actions";
import {
  formatDateInTimezone,
  getAvailabilityRange,
} from "@/lib/scheduling";
import {
  minutesToTime,
  timeToMinutes,
  type AvailabilityPeriod,
  type PeriodStatus,
} from "@/lib/scheduling-core";
import { z } from "zod";

type SearchParams = Promise<{
  date?: string;
  start?: string;
  view?: string;
}>;
type CalendarView = "day" | "week" | "month";
type RangeCalendarView = Exclude<CalendarView, "day">;

export default function BookingsPage({
  searchParams,
}: {
  readonly searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<BookingsFallback />}>
      <BookingsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function BookingsContent({
  searchParams,
}: {
  readonly searchParams: SearchParams;
}) {
  await connection();
  const user = await requireStaff();
  const params = await searchParams;
  const settings = await prisma.schedulingSettings.findUniqueOrThrow({
    where: { id: "main" },
  });
  const businessToday = formatDateInTimezone(new Date(), settings.timezone);
  const parsedDate = z.iso.date().safeParse(params.date);
  const date =
    parsedDate.success
      ? parsedDate.data
      : businessToday;
  const view =
    params.view === "week" || params.view === "month" ? params.view : "day";
  const calendarStart = getCalendarStart(date, view);
  const calendarDays = getCalendarDays(calendarStart, view);
  const [calendar, bookings, blocks] = await Promise.all([
    getAvailabilityRange(calendarStart, calendarDays),
    prisma.booking.findMany({
      where: { date: new Date(`${date}T00:00:00.000Z`) },
      orderBy: [{ startTime: "asc" }, { createdAt: "asc" }],
    }),
    prisma.availabilityBlock.findMany({
      where: { date: new Date(`${date}T00:00:00.000Z`) },
      orderBy: { startTime: "asc" },
    }),
  ]);
  const availability = calendar.find((day) => day.date === date) ?? calendar[0];
  if (!availability) throw new Error("Availability could not be calculated.");
  const dateObject = new Date(`${date}T00:00:00.000Z`);
  const previousDate = new Date(dateObject);
  previousDate.setUTCDate(previousDate.getUTCDate() - 1);
  const nextDate = new Date(dateObject);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const previousPeriod = shiftPeriod(calendarStart, view, -1);
  const nextPeriod = shiftPeriod(calendarStart, view, 1);
  const startTime =
    params.start && /^([01]\d|2[0-3]):[0-5]\d$/.test(params.start)
    ? params.start
    : "";
  const endTime =
    startTime && timeToMinutes(startTime) + settings.defaultDuration < 1440
      ? minutesToTime(timeToMinutes(startTime) + settings.defaultDuration)
      : "";

  return (
    <section className="admin-content scheduling-content">
      <nav className="admin-breadcrumb" aria-label="Breadcrumb">
        <Link href="/backoffice/dashboard">Backoffice</Link>
        <span>/</span>
        <span>Bookings</span>
      </nav>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">Availability management</p>
          <h1>Bookings</h1>
        </div>
        <Link className="admin-exit" href="/availability">
          Public availability ↗
        </Link>
      </div>
      <p className="admin-intro">
        Add or manage confirmed bookings. Customers contact the business
        directly; no customer details are collected here.
      </p>

      <nav className="calendar-view-switch" aria-label="Calendar view">
        {(["day", "week", "month"] as const).map((calendarView) => (
          <Link
            aria-current={view === calendarView ? "page" : undefined}
            href={`/backoffice/bookings?date=${date}&view=${calendarView}`}
            key={calendarView}
          >
            {calendarView[0].toUpperCase() + calendarView.slice(1)}
          </Link>
        ))}
      </nav>
      {view !== "day" && (
        <div className="scheduling-card">
          <div className="calendar-period-heading">
            <Link
              href={`/backoffice/bookings?date=${previousPeriod}&view=${view}`}
            >
              ← Previous {view}
            </Link>
            <h2>{calendarPeriodLabel(calendarStart, view)}</h2>
            <Link href={`/backoffice/bookings?date=${nextPeriod}&view=${view}`}>
              Next {view} →
            </Link>
          </div>
          <div className={`backoffice-calendar backoffice-calendar-${view}`}>
            {view === "month" &&
              Array.from(
                { length: new Date(`${calendarStart}T00:00:00.000Z`).getUTCDay() },
                (_, index) => (
                  <span
                    aria-hidden="true"
                    className="calendar-day-spacer"
                    key={`spacer-${index}`}
                  />
                ),
              )}
            {calendar.map((day) => (
              <Link
                aria-current={date === day.date ? "date" : undefined}
                className={`calendar-day${!day.isOpen ? " calendar-day-closed" : ""}`}
                href={`/backoffice/bookings?date=${day.date}&view=day`}
                key={day.date}
              >
                <span>
                  {new Date(`${day.date}T12:00:00Z`).toLocaleDateString("en", {
                    weekday: "short",
                    timeZone: "UTC",
                  })}
                </span>
                <strong>
                  {new Date(`${day.date}T12:00:00Z`).toLocaleDateString("en", {
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </strong>
                <small>{getCalendarDaySummary(day)}</small>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="schedule-date-navigation">
        <Link
          aria-label="Previous day"
          href={`/backoffice/bookings?date=${view === "day" ? previousDate.toISOString().slice(0, 10) : previousPeriod}&view=${view}`}
        >
          ← Previous
        </Link>
        <form action="/backoffice/bookings" method="get">
          <label>
            <span className="sr-only">Select date</span>
            <input defaultValue={date} name="date" type="date" />
          </label>
          <input name="view" type="hidden" value={view} />
          <button className="button-outline" type="submit">
            Go
          </button>
        </form>
        <Link
          aria-label="Next day"
          href={`/backoffice/bookings?date=${view === "day" ? nextDate.toISOString().slice(0, 10) : nextPeriod}&view=${view}`}
        >
          Next →
        </Link>
      </div>

      <div className="scheduling-card">
        <h2>Daily timeline</h2>
        <p className="schedule-date-label">
          {dateObject.toLocaleDateString("en", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })}
          {availability.isOpen
            ? ` · ${availability.openingTime}–${availability.closingTime}`
            : " · Closed"}
        </p>
        <div className="schedule-timeline">
          {availability.periods.map((period, index) => (
            <DailyPeriod
              date={date}
              key={`${period.startTime}-${index}`}
              period={period}
            />
          ))}
          {availability.periods.length === 0 && (
            <p className="empty-message">
              {availability.isOpen
                ? "No periods are available on this date."
                : "This date is closed. Configure weekly hours or add a special date."}
            </p>
          )}
        </div>
      </div>

      <form
        action={createBookingAction}
        className="scheduling-card"
        id="create-booking"
      >
        <h2>Confirm a booking</h2>
        <div className="scheduling-fields">
          <label className="form-field">
            <span>Date</span>
            <input
              defaultValue={date}
              min={businessToday}
              name="date"
              required
              type="date"
            />
          </label>
          <label className="form-field">
            <span>Start time</span>
            <input defaultValue={startTime} name="startTime" required type="time" />
          </label>
          <label className="form-field">
            <span>End time</span>
            <input defaultValue={endTime} name="endTime" required type="time" />
          </label>
          <label className="form-field">
            <span>Internal note</span>
            <input maxLength={1000} name="internalNote" />
          </label>
        </div>
        <button className="button button-dark" type="submit">
          Confirm booking
        </button>
      </form>

      <form action={createAvailabilityBlockAction} className="scheduling-card">
        <h2>Block an available period</h2>
        <div className="scheduling-fields">
          <label className="form-field">
            <span>Date</span>
            <input
              defaultValue={date}
              min={businessToday}
              name="date"
              required
              type="date"
            />
          </label>
          <label className="form-field">
            <span>Start time</span>
            <input name="startTime" required type="time" />
          </label>
          <label className="form-field">
            <span>End time</span>
            <input name="endTime" required type="time" />
          </label>
          <label className="form-field">
            <span>Internal note</span>
            <input maxLength={1000} name="internalNote" />
          </label>
        </div>
        <button className="button button-dark" type="submit">
          Block period
        </button>
      </form>

      <div className="scheduling-card">
        <h2>Bookings for this date</h2>
        {bookings.length === 0 ? (
          <p className="empty-message">No bookings for this date.</p>
        ) : (
          <div className="scheduling-record-list">
            {bookings.map((booking) => (
              <div
                className="scheduling-record scheduling-booking"
                id={`booking-${booking.id}`}
                key={booking.id}
              >
                <div className="scheduling-record-status">
                  <strong>{booking.startTime}–{booking.endTime}</strong>
                  <span
                    className={`slot-status slot-${booking.status === BookingStatus.CONFIRMED ? "booked" : "unavailable"}`}
                  >
                    {booking.status.toLowerCase()}
                  </span>
                  {booking.internalNote && <small>{booking.internalNote}</small>}
                </div>
                {booking.status === BookingStatus.CONFIRMED && (
                  <div className="scheduling-actions">
                    <form action={updateBookingAction} className="booking-edit-form">
                      <input name="bookingId" type="hidden" value={booking.id} />
                      <input name="date" type="hidden" value={date} />
                      <label>
                        <span className="sr-only">Start time</span>
                        <input
                          defaultValue={booking.startTime}
                          name="startTime"
                          required
                          type="time"
                        />
                      </label>
                      <label>
                        <span className="sr-only">End time</span>
                        <input
                          defaultValue={booking.endTime}
                          name="endTime"
                          required
                          type="time"
                        />
                      </label>
                      <label>
                        <span className="sr-only">Internal note</span>
                        <input
                          defaultValue={booking.internalNote ?? ""}
                          maxLength={1000}
                          name="internalNote"
                          placeholder="Internal note"
                        />
                      </label>
                      <button className="button-outline" type="submit">
                        Save
                      </button>
                    </form>
                    <form action={cancelBookingAction}>
                      <input name="bookingId" type="hidden" value={booking.id} />
                      <button className="button-destructive" type="submit">
                        Cancel
                      </button>
                    </form>
                  </div>
                )}
                {user.role === UserRole.ADMIN &&
                  booking.internalNote?.startsWith("[demo-seed] ") && (
                    <form action={deleteDemoBookingAction}>
                      <input
                        name="bookingId"
                        type="hidden"
                        value={booking.id}
                      />
                      <button className="button-outline" type="submit">
                        Delete demo
                      </button>
                    </form>
                  )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="scheduling-card">
        <h2>Blocked periods for this date</h2>
        {blocks.length === 0 ? (
          <p className="empty-message">No manually blocked periods.</p>
        ) : (
          <div className="scheduling-record-list">
            {blocks.map((block) => (
              <div className="scheduling-record" key={block.id}>
                <div>
                  <strong>{block.startTime}–{block.endTime}</strong>
                  {block.internalNote && <small>{block.internalNote}</small>}
                </div>
                <form action={deleteAvailabilityBlockAction}>
                  <input name="blockId" type="hidden" value={block.id} />
                  <button className="button-outline" type="submit">
                    Release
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

function DailyPeriod({
  date,
  period,
}: {
  readonly date: string;
  readonly period: AvailabilityPeriod;
}) {
  if (period.status === "AVAILABLE") {
    return (
      <Link
        className="schedule-period-link slot-available"
        href={`/backoffice/bookings?date=${date}&start=${period.startTime}#create-booking`}
      >
        <strong>{period.startTime}–{period.endTime}</strong>
        <span>Available · click to book</span>
      </Link>
    );
  }
  if (period.status === "BOOKED" && period.bookingId) {
    return (
      <Link
        className="schedule-period-label slot-booked"
        href={`/backoffice/bookings?date=${date}#booking-${period.bookingId}`}
      >
        <strong>{period.startTime}–{period.endTime}</strong>
        <span>Booked · manage</span>
      </Link>
    );
  }
  return (
    <div className={`schedule-period-label slot-${period.status.toLowerCase()}`}>
      <strong>{period.startTime}–{period.endTime}</strong>
      <span>{getPeriodLabel(period.status)}</span>
    </div>
  );
}

function getCalendarStart(date: string, view: CalendarView) {
  const start = new Date(`${date}T00:00:00.000Z`);
  if (view === "week") start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  if (view === "month") start.setUTCDate(1);
  return start.toISOString().slice(0, 10);
}

function getDaysInMonth(date: string) {
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function getCalendarDays(date: string, view: CalendarView) {
  if (view === "month") return getDaysInMonth(date);
  if (view === "week") return 7;
  return 1;
}

function getCalendarDaySummary(day: {
  isOpen: boolean;
  availablePeriods: { startTime: string; endTime: string }[];
}) {
  if (!day.isOpen) return "Closed";
  const count = day.availablePeriods.length;
  return `${count} available range${count === 1 ? "" : "s"}`;
}

function shiftPeriod(
  date: string,
  view: CalendarView,
  offset: number,
) {
  const result = new Date(`${date}T00:00:00.000Z`);
  if (view === "month") {
    result.setUTCMonth(result.getUTCMonth() + offset);
  } else {
    result.setUTCDate(result.getUTCDate() + offset * 7);
  }
  return result.toISOString().slice(0, 10);
}

function calendarPeriodLabel(date: string, view: RangeCalendarView) {
  const start = new Date(`${date}T00:00:00.000Z`);
  if (view === "month") {
    return start.toLocaleDateString("en", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  return `${start.toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" })} – ${end.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
}

function getPeriodLabel(status: PeriodStatus) {
  if (status === "BOOKED") return "Booked";
  if (status === "BREAK") return "Break";
  return "Unavailable";
}

function BookingsFallback() {
  return (
    <section aria-busy="true" className="admin-content">
      <p className="eyebrow">Availability management</p>
      <h1>Bookings</h1>
      <p className="admin-intro">Loading the daily schedule…</p>
    </section>
  );
}
