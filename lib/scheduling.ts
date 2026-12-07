import { BookingStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  bookingConflictsWith,
  calculateAvailability,
  SchedulingValidationError,
  validateBookingDuration,
  type AvailabilityResult,
  type DailyAvailabilityInput,
} from "@/lib/scheduling-core";

export type SchedulingClient = typeof prisma | Prisma.TransactionClient;

export function parseScheduleDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Choose a valid date.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (date.toISOString().slice(0, 10) !== value) {
    throw new Error("Choose a valid date.");
  }
  return date;
}

export function formatDateInTimezone(value: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  const year = values.get("year");
  const month = values.get("month");
  const day = values.get("day");
  if (!year || !month || !day) {
    throw new Error("Could not determine the current business date.");
  }
  return `${year}-${month}-${day}`;
}

export async function getBusinessDate(client: SchedulingClient = prisma) {
  const settings = await client.schedulingSettings.findUniqueOrThrow({
    where: { id: "main" },
  });
  return formatDateInTimezone(new Date(), settings.timezone);
}

function addDays(date: Date, count: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + count);
  return result;
}

async function loadAvailability(
  client: SchedulingClient,
  dateStrings: string[],
  exceptBookingId?: string,
): Promise<AvailabilityResult[]> {
  const dates = dateStrings.map(parseScheduleDate);
  if (dates.length === 0) return [];

  const firstDate = dates[0];
  const lastDate = dates.at(-1);
  if (!lastDate) return [];
  const endDate = addDays(lastDate, 1);
  const [settings, hours, exceptions, bookings, blocks] = await Promise.all([
    client.schedulingSettings.findUnique({ where: { id: "main" } }),
    client.operatingHours.findMany({ include: { breaks: true } }),
    client.scheduleException.findMany({
      where: { date: { gte: firstDate, lt: endDate } },
      include: { breaks: true },
    }),
    client.booking.findMany({
      where: {
        date: { gte: firstDate, lt: endDate },
        status: BookingStatus.CONFIRMED,
        ...(exceptBookingId ? { id: { not: exceptBookingId } } : {}),
      },
      select: { id: true, date: true, startTime: true, endTime: true, status: true },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    client.availabilityBlock.findMany({
      where: { date: { gte: firstDate, lt: endDate } },
      select: { date: true, startTime: true, endTime: true },
    }),
  ]);
  if (!settings) {
    throw new Error("Scheduling settings have not been initialized.");
  }

  const hoursByDay = new Map(hours.map((row) => [row.dayOfWeek, row]));
  const exceptionsByDate = new Map(
    exceptions.map((row) => [row.date.toISOString().slice(0, 10), row]),
  );
  const bookingsByDate = new Map<
    string,
    DailyAvailabilityInput["bookings"]
  >();
  for (const booking of bookings) {
    const key = booking.date.toISOString().slice(0, 10);
    const sameDay = bookingsByDate.get(key) ?? [];
    sameDay.push(booking);
    bookingsByDate.set(key, sameDay);
  }
  const blocksByDate = new Map<string, DailyAvailabilityInput["blocks"]>();
  for (const block of blocks) {
    const key = block.date.toISOString().slice(0, 10);
    const sameDay = blocksByDate.get(key) ?? [];
    sameDay.push(block);
    blocksByDate.set(key, sameDay);
  }

  return dates.map((date) => {
    const dateString = date.toISOString().slice(0, 10);
    const exception = exceptionsByDate.get(dateString);
    const weekday = date.getUTCDay();
    const input: DailyAvailabilityInput = {
      date: dateString,
      weekday,
      operatingHours: hoursByDay.get(weekday) ?? null,
      exception: exception
        ? {
            isClosed: exception.isClosed,
            customOpeningTime: exception.customOpeningTime,
            customClosingTime: exception.customClosingTime,
            breaks: exception.breaks,
          }
        : null,
      bookings: bookingsByDate.get(dateString) ?? [],
      blocks: blocksByDate.get(dateString) ?? [],
      bufferMinutes: settings.bufferMinutes,
      minimumDuration: settings.minimumDuration,
      maximumDuration: settings.maximumDuration,
      durationIncrement: settings.durationIncrement,
    };
    return calculateAvailability(input);
  });
}

export async function getAvailabilityRange(
  startDate: string,
  dayCount: number,
): Promise<AvailabilityResult[]> {
  if (!Number.isInteger(dayCount) || dayCount < 1 || dayCount > 62) {
    throw new Error("Availability ranges must contain between 1 and 62 days.");
  }
  const start = parseScheduleDate(startDate);
  const dateStrings = Array.from({ length: dayCount }, (_, index) =>
    addDays(start, index).toISOString().slice(0, 10),
  );
  return loadAvailability(prisma, dateStrings);
}

export async function getAvailablePeriods(date: string) {
  const [result] = await loadAvailability(prisma, [date]);
  return result;
}

export async function getAvailablePeriodsInTransaction(
  transaction: Prisma.TransactionClient,
  date: string,
) {
  const [result] = await loadAvailability(transaction, [date]);
  return result;
}

export async function validateBooking(
  client: SchedulingClient,
  date: string,
  startTime: string,
  endTime: string,
  exceptBookingId?: string,
) {
  const parsedDate = parseScheduleDate(date);
  const settings = await client.schedulingSettings.findUnique({
    where: { id: "main" },
  });
  if (!settings) {
    throw new Error("Scheduling settings have not been initialized.");
  }
  validateBookingDuration(startTime, endTime, settings);

  const [availability, activeBookings] = await Promise.all([
    loadAvailability(client, [date], exceptBookingId).then(([result]) => result),
    client.booking.findMany({
      where: {
        date: parsedDate,
        status: BookingStatus.CONFIRMED,
        ...(exceptBookingId ? { id: { not: exceptBookingId } } : {}),
      },
      select: { startTime: true, endTime: true },
    }),
  ]);
  if (
    !availability.availablePeriods.some(
      (period) => startTime >= period.startTime && endTime <= period.endTime,
    )
  ) {
    throw new SchedulingValidationError(
      "The selected time is outside operating hours or overlaps a break or blocked period.",
    );
  }
  if (
    activeBookings.some((booking) =>
      bookingConflictsWith(
        { startTime, endTime },
        booking,
        settings.bufferMinutes,
      ),
    )
  ) {
    throw new SchedulingValidationError(
      "This booking conflicts with another booking or its buffer.",
    );
  }
}

export async function acquireSchedulingLock(
  transaction: Prisma.TransactionClient,
) {
  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('royals-common-yard-schedule'))`;
}
