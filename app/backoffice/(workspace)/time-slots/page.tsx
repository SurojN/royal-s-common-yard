import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SlotStatus, UserRole } from "@prisma/client";
import { requireStaff } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import {
  createSlotAction,
  updateSlotStatusAction,
} from "@/app/backoffice/time-slots/actions";

export default function TimeSlotsPage() {
  return (
    <Suspense fallback={<TimeSlotsFallback />}>
      <TimeSlotsContent />
    </Suspense>
  );
}

async function TimeSlotsContent() {
  await connection();
  const user = await requireStaff();
  const slots = await prisma.timeSlot.findMany({
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    where: { date: { gte: new Date(new Date().toISOString().slice(0, 10)) } },
    take: 150,
  });

  return (
    <section className="dashboard-main">
        <nav className="admin-breadcrumb">
          <Link href="/backoffice/dashboard">Backoffice</Link>
          <span>/</span>
          <span>Time slots</span>
        </nav>
        <div className="admin-heading">
          <div>
            <p className="eyebrow">Availability management</p>
            <h1>Time slots</h1>
          </div>
          <Link className="admin-exit" href="/availability">
            Public availability ↗
          </Link>
        </div>
      <form action={createSlotAction} className="slot-create-form">
        <label className="form-field">
          <span>Date</span>
          <input
            name="date"
            min={new Date().toISOString().slice(0, 10)}
            required
            type="date"
          />
        </label>
        <label className="form-field">
          <span>Start</span>
          <input name="startTime" required type="time" />
        </label>
        <label className="form-field">
          <span>End</span>
          <input name="endTime" required type="time" />
        </label>
        <button className="button button-dark" type="submit">
          Add time slot
        </button>
      </form>
      <div className="slot-table">
        <div className="slot-table-head">
          <span>Date</span>
          <span>Time</span>
          <span>Status</span>
          <span>Update</span>
        </div>
        {slots.map((slot) => (
          <div className="slot-table-row" key={slot.id}>
            <span>
              {slot.date.toLocaleDateString("en", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
            <span>
              {slot.startTime} – {slot.endTime}
            </span>
            <span className={`slot-status slot-${slot.status.toLowerCase()}`}>
              {slot.status.toLowerCase()}
            </span>
            <form action={updateSlotStatusAction} className="slot-status-form">
              <input name="slotId" type="hidden" value={slot.id} />
              <select
                aria-label={`Set status for ${slot.startTime}`}
                defaultValue={slot.status}
                name="status"
              >
                <option value={SlotStatus.AVAILABLE}>Available</option>
                <option value={SlotStatus.BOOKED}>Booked</option>
                {user.role === UserRole.ADMIN && (
                  <option value={SlotStatus.UNAVAILABLE}>Unavailable</option>
                )}
              </select>
              <button
                aria-label="Save status"
                title="Save status"
                type="submit"
              >
                ↵
              </button>
            </form>
          </div>
        ))}
        {slots.length === 0 && (
          <p className="empty-message">
            No time slots yet. Add the first date above.
          </p>
        )}
      </div>
    </section>
  );
}

function TimeSlotsFallback() {
  return (
    <section aria-busy="true" className="dashboard-main slot-loading-shell">
        <nav className="admin-breadcrumb">
          <Link href="/backoffice/dashboard">Backoffice</Link>
          <span>/</span>
          <span>Time slots</span>
        </nav>
        <div className="admin-heading">
          <div>
            <p className="eyebrow">Availability management</p>
            <h1>Time slots</h1>
          </div>
          <Link className="admin-exit" href="/availability">
            Public availability ↗
          </Link>
        </div>
        <div className="slot-create-form slot-loading-form" aria-hidden="true">
          <span className="slot-skeleton" />
          <span className="slot-skeleton" />
          <span className="slot-skeleton" />
          <span className="slot-skeleton slot-skeleton-button" />
        </div>
        <div aria-hidden="true" className="slot-table">
          <div className="slot-table-head">
            <span>Date</span>
            <span>Time</span>
            <span>Status</span>
            <span>Update</span>
          </div>
          <div className="slot-table-row slot-loading-row">
            <span className="slot-skeleton" />
            <span className="slot-skeleton" />
            <span className="slot-skeleton" />
            <span className="slot-skeleton" />
          </div>
        </div>
        <p className="empty-message" role="status">
          Loading dates and time slots…
        </p>
    </section>
  );
}
