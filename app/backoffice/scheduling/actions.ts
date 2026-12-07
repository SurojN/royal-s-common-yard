"use server";

import { BookingStatus, Prisma, UserRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import {
  acquireSchedulingLock,
  getBusinessDate,
  getAvailablePeriodsInTransaction,
  parseScheduleDate,
  validateBooking,
  type SchedulingClient,
} from "@/lib/scheduling";
import {
  SchedulingValidationError,
  timeToMinutes,
} from "@/lib/scheduling-core";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const timeSchema = z.string().regex(timePattern);
const dateSchema = z.iso.date();

function requireFormValue<T>(
  schema: z.ZodType<T>,
  value: FormDataEntryValue | null,
  fieldName: string,
) {
  if (value === null) throw new Error(`The ${fieldName} field is required.`);
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new Error(`Check the ${fieldName} field.`);
  return parsed.data;
}

async function requireScheduler() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user;
}

async function requireAdministrator() {
  const user = await requireScheduler();
  if (user.role !== UserRole.ADMIN) {
    throw new Error("Only administrators can change schedule settings.");
  }
  return user;
}

async function assertNotBeforeBusinessDate(
  client: SchedulingClient,
  date: string,
) {
  const businessToday = await getBusinessDate(client);
  if (date < businessToday) {
    throw new Error("Scheduling changes must use today or a future date.");
  }
}

function parseBreaks(value: FormDataEntryValue | null) {
  const text = z.string().max(500).optional().parse(value ?? undefined) ?? "";
  const ranges = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = /^([01]\d|2[0-3]):[0-5]\d\s*-\s*([01]\d|2[0-3]):[0-5]\d$/.exec(
        line,
      );
      if (!match) {
        throw new Error("Enter each break as HH:mm-HH:mm on a separate line.");
      }
      if (match[1] >= match[2]) {
        throw new Error("Each break must end after it starts.");
      }
      return { startTime: match[1], endTime: match[2] };
    })
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
  for (let index = 1; index < ranges.length; index += 1) {
    if (ranges[index].startTime < ranges[index - 1].endTime) {
      throw new Error("Break periods cannot overlap.");
    }
  }
  return ranges;
}

async function replaceBreaks(
  transaction: Prisma.TransactionClient,
  parent: { operatingHoursId: string } | { scheduleExceptionId: string },
  ranges: ReturnType<typeof parseBreaks>,
) {
  if ("operatingHoursId" in parent) {
    await transaction.scheduleBreak.deleteMany({
      where: { operatingHoursId: parent.operatingHoursId },
    });
    if (ranges.length) {
      await transaction.scheduleBreak.createMany({
        data: ranges.map((range) => ({
          ...range,
          operatingHoursId: parent.operatingHoursId,
        })),
      });
    }
  } else {
    await transaction.scheduleBreak.deleteMany({
      where: { scheduleExceptionId: parent.scheduleExceptionId },
    });
    if (ranges.length) {
      await transaction.scheduleBreak.createMany({
        data: ranges.map((range) => ({
          ...range,
          scheduleExceptionId: parent.scheduleExceptionId,
        })),
      });
    }
  }
}

function assertBreaksWithinHours(
  ranges: ReturnType<typeof parseBreaks>,
  openingTime: string,
  closingTime: string,
) {
  for (const range of ranges) {
    if (
      range.startTime < openingTime ||
      range.endTime > closingTime ||
      timeToMinutes(range.startTime) >= timeToMinutes(range.endTime)
    ) {
      throw new Error("Break periods must be within the operating hours.");
    }
  }
}

async function ensureExistingBookingsStillFit(
  transaction: Prisma.TransactionClient,
  bookingIds: string[],
) {
  const bookings = await transaction.booking.findMany({
    where: { id: { in: bookingIds } },
    select: { id: true, date: true, startTime: true, endTime: true },
  });
  const results = await Promise.all(
    bookings.map(async (booking) => {
      try {
        await validateBooking(
          transaction,
          booking.date.toISOString().slice(0, 10),
          booking.startTime,
          booking.endTime,
          booking.id,
        );
        return null;
      } catch (error) {
        if (!(error instanceof SchedulingValidationError)) throw error;
        return booking.date.toISOString().slice(0, 10);
      }
    }),
  );
  const conflicts = results.filter(
    (date): date is string => date !== null,
  );
  if (conflicts.length) {
    const conflictingDates: string[] = Array.from(new Set<string>(conflicts));
    throw new Error(
      `This schedule conflicts with ${conflicts.length} existing booking${conflicts.length === 1 ? "" : "s"} (${conflictingDates.join(", ")}). Resolve those bookings first.`,
    );
  }
}

export async function createBookingAction(formData: FormData) {
  const user = await requireScheduler();
  const date = requireFormValue(dateSchema, formData.get("date"), "date");
  const startTime = requireFormValue(
    timeSchema,
    formData.get("startTime"),
    "start time",
  );
  const endTime = requireFormValue(
    timeSchema,
    formData.get("endTime"),
    "end time",
  );
  const internalNote = z
    .string()
    .trim()
    .max(1000)
    .optional()
    .parse(formData.get("internalNote") ?? undefined);

  await prisma.$transaction(
    async (transaction) => {
      await acquireSchedulingLock(transaction);
      await assertNotBeforeBusinessDate(transaction, date);
      await validateBooking(transaction, date, startTime, endTime);
      const booking = await transaction.booking.create({
        data: {
          date: parseScheduleDate(date),
          startTime,
          endTime,
          internalNote: internalNote || null,
          createdById: user.id,
          updatedById: user.id,
          history: {
            create: {
              previousStatus: null,
              newStatus: BookingStatus.CONFIRMED,
              changedById: user.id,
              note: "Booking confirmed.",
            },
          },
        },
      });
      return booking;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );

  revalidateSchedulingViews();
}

export async function updateBookingAction(formData: FormData) {
  const user = await requireScheduler();
  const bookingId = requireFormValue(
    z.string().min(1).max(64),
    formData.get("bookingId"),
    "booking",
  );
  const date = requireFormValue(dateSchema, formData.get("date"), "date");
  const startTime = requireFormValue(timeSchema, formData.get("startTime"), "start time");
  const endTime = requireFormValue(timeSchema, formData.get("endTime"), "end time");
  const internalNote = z.string().trim().max(1000).optional().parse(
    formData.get("internalNote") ?? undefined,
  );

  await prisma.$transaction(
    async (transaction) => {
      await acquireSchedulingLock(transaction);
      await assertNotBeforeBusinessDate(transaction, date);
      const current = await transaction.booking.findUnique({
        where: { id: bookingId },
        select: { status: true },
      });
      if (!current || current.status !== BookingStatus.CONFIRMED) {
        throw new Error("This booking is no longer active.");
      }
      await validateBooking(
        transaction,
        date,
        startTime,
        endTime,
        bookingId,
      );
      await transaction.booking.update({
        where: { id: bookingId },
        data: {
          date: parseScheduleDate(date),
          startTime,
          endTime,
          internalNote: internalNote || null,
          updatedById: user.id,
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );

  revalidateSchedulingViews();
}

export async function cancelBookingAction(formData: FormData) {
  const user = await requireScheduler();
  const bookingId = requireFormValue(
    z.string().min(1).max(64),
    formData.get("bookingId"),
    "booking",
  );
  await prisma.$transaction(
    async (transaction) => {
      await acquireSchedulingLock(transaction);
      const current = await transaction.booking.findUnique({
        where: { id: bookingId },
        select: { status: true },
      });
      if (!current || current.status !== BookingStatus.CONFIRMED) {
        throw new Error("This booking is no longer active.");
      }
      const updated = await transaction.booking.updateMany({
        where: { id: bookingId, status: BookingStatus.CONFIRMED },
        data: {
          status: BookingStatus.CANCELLED,
          updatedById: user.id,
        },
      });
      if (updated.count !== 1) {
        throw new Error("This booking was changed by another user.");
      }
      await transaction.bookingStatusHistory.create({
        data: {
          bookingId,
          previousStatus: BookingStatus.CONFIRMED,
          newStatus: BookingStatus.CANCELLED,
          changedById: user.id,
          note: "Booking cancelled.",
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
  revalidateSchedulingViews();
}

export async function deleteDemoBookingAction(formData: FormData) {
  await requireAdministrator();
  const bookingId = requireFormValue(
    z.string().min(1).max(64),
    formData.get("bookingId"),
    "booking",
  );
  await prisma.$transaction(async (transaction) => {
    await acquireSchedulingLock(transaction);
    const deleted = await transaction.booking.deleteMany({
      where: {
        id: bookingId,
        internalNote: { startsWith: "[demo-seed] " },
      },
    });
    if (deleted.count !== 1) {
      throw new Error("This is not a demo booking or it no longer exists.");
    }
  });
  revalidateSchedulingViews();
}

export async function saveOperatingDayAction(formData: FormData) {
  await requireAdministrator();
  const dayOfWeek = requireFormValue(
    z.coerce.number().int().min(0).max(6),
    formData.get("dayOfWeek"),
    "weekday",
  );
  const isOpen = formData.get("isOpen") === "on";
  const openingTime = isOpen
    ? requireFormValue(timeSchema, formData.get("openingTime"), "opening time")
    : null;
  const closingTime = isOpen
    ? requireFormValue(timeSchema, formData.get("closingTime"), "closing time")
    : null;
  const breaks = parseBreaks(formData.get("breaks"));
  if (isOpen && openingTime && closingTime) {
    if (openingTime >= closingTime) {
      throw new Error("Closing time must be after opening time.");
    }
    assertBreaksWithinHours(breaks, openingTime, closingTime);
  } else if (breaks.length) {
    throw new Error("Closed days cannot have break periods.");
  }

  await prisma.$transaction(
    async (transaction) => {
      await acquireSchedulingLock(transaction);
      const businessToday = parseScheduleDate(
        await getBusinessDate(transaction),
      );
      const existing = await transaction.operatingHours.upsert({
        where: { dayOfWeek },
        create: {
          dayOfWeek,
          isOpen,
          openingTime,
          closingTime,
        },
        update: {
          isOpen,
          openingTime,
          closingTime,
        },
      });
      await replaceBreaks(
        transaction,
        { operatingHoursId: existing.id },
        breaks,
      );

      const candidates = await transaction.booking.findMany({
        where: {
          status: BookingStatus.CONFIRMED,
          date: { gte: businessToday },
        },
        select: { id: true, date: true },
      });
      const exceptions = await transaction.scheduleException.findMany({
        where: {
          date: { in: candidates.map((booking) => booking.date) },
        },
        select: { date: true },
      });
      const overriddenDates = new Set(
        exceptions.map((exception) => exception.date.toISOString().slice(0, 10)),
      );
      const affectedIds = candidates
        .filter(
          (booking) =>
            booking.date.getUTCDay() === dayOfWeek &&
            !overriddenDates.has(booking.date.toISOString().slice(0, 10)),
        )
        .map((booking) => booking.id);
      await ensureExistingBookingsStillFit(transaction, affectedIds);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );

  revalidateSchedulingViews();
}

export async function saveSchedulingSettingsAction(formData: FormData) {
  await requireAdministrator();
  const timezone = requireFormValue(
    z.string().trim().min(1).max(100),
    formData.get("timezone"),
    "timezone",
  );
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    throw new Error("Enter a valid IANA timezone.");
  }
  const values = {
    timezone,
    defaultDuration: requireFormValue(
      z.coerce.number().int().min(1).max(1440),
      formData.get("defaultDuration"),
      "default duration",
    ),
    minimumDuration: requireFormValue(
      z.coerce.number().int().min(1).max(1440),
      formData.get("minimumDuration"),
      "minimum duration",
    ),
    maximumDuration: requireFormValue(
      z.coerce.number().int().min(1).max(1440),
      formData.get("maximumDuration"),
      "maximum duration",
    ),
    durationIncrement: requireFormValue(
      z.coerce.number().int().min(1).max(1440),
      formData.get("durationIncrement"),
      "duration increment",
    ),
    bufferMinutes: requireFormValue(
      z.coerce.number().int().min(0).max(1440),
      formData.get("bufferMinutes"),
      "buffer",
    ),
  };
  if (
    values.minimumDuration > values.maximumDuration ||
    values.defaultDuration < values.minimumDuration ||
    values.defaultDuration > values.maximumDuration ||
    values.defaultDuration % values.durationIncrement !== 0 ||
    Math.ceil(values.minimumDuration / values.durationIncrement) *
      values.durationIncrement >
      values.maximumDuration
  ) {
    throw new Error(
      "Choose a default duration that matches the increment and ensure at least one valid duration fits between the minimum and maximum.",
    );
  }

  await prisma.$transaction(
    async (transaction) => {
      await acquireSchedulingLock(transaction);
      const businessToday = parseScheduleDate(
        await getBusinessDate(transaction),
      );
      await transaction.schedulingSettings.update({
        where: { id: "main" },
        data: values,
      });
      const bookings = await transaction.booking.findMany({
        where: {
          status: BookingStatus.CONFIRMED,
          date: { gte: businessToday },
        },
        select: { id: true },
      });
      await ensureExistingBookingsStillFit(
        transaction,
        bookings.map((booking) => booking.id),
      );
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );

  revalidateSchedulingViews();
}

export async function saveScheduleExceptionAction(formData: FormData) {
  const user = await requireAdministrator();
  const date = requireFormValue(dateSchema, formData.get("date"), "date");
  const isClosed = formData.get("isClosed") === "on";
  const openingTime = isClosed
    ? null
    : requireFormValue(timeSchema, formData.get("openingTime"), "opening time");
  const closingTime = isClosed
    ? null
    : requireFormValue(timeSchema, formData.get("closingTime"), "closing time");
  const note = z.string().trim().max(500).optional().parse(
    formData.get("note") ?? undefined,
  );
  const breaks = parseBreaks(formData.get("breaks"));
  if (!isClosed && openingTime && closingTime) {
    if (openingTime >= closingTime) {
      throw new Error("Closing time must be after opening time.");
    }
    assertBreaksWithinHours(breaks, openingTime, closingTime);
  } else if (breaks.length) {
    throw new Error("Closed dates cannot have break periods.");
  }

  await prisma.$transaction(
    async (transaction) => {
      await acquireSchedulingLock(transaction);
      await assertNotBeforeBusinessDate(transaction, date);
      const exception = await transaction.scheduleException.upsert({
        where: { date: parseScheduleDate(date) },
        create: {
          date: parseScheduleDate(date),
          isClosed,
          customOpeningTime: openingTime,
          customClosingTime: closingTime,
          note: note || null,
          createdById: user.id,
          updatedById: user.id,
        },
        update: {
          isClosed,
          customOpeningTime: openingTime,
          customClosingTime: closingTime,
          note: note || null,
          updatedById: user.id,
        },
      });
      await replaceBreaks(
        transaction,
        { scheduleExceptionId: exception.id },
        breaks,
      );
      const affected = await transaction.booking.findMany({
        where: { date: parseScheduleDate(date), status: BookingStatus.CONFIRMED },
        select: { id: true },
      });
      await ensureExistingBookingsStillFit(
        transaction,
        affected.map((booking) => booking.id),
      );
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
  revalidateSchedulingViews();
}

export async function deleteScheduleExceptionAction(formData: FormData) {
  await requireAdministrator();
  const exceptionId = requireFormValue(
    z.string().min(1).max(64),
    formData.get("exceptionId"),
    "schedule exception",
  );
  await prisma.$transaction(
    async (transaction) => {
      await acquireSchedulingLock(transaction);
      const exception = await transaction.scheduleException.findUnique({
        where: { id: exceptionId },
        select: { date: true },
      });
      if (!exception) throw new Error("Schedule exception not found.");
      const bookings = await transaction.booking.findMany({
        where: {
          date: exception.date,
          status: BookingStatus.CONFIRMED,
        },
        select: { id: true },
      });
      await transaction.scheduleException.delete({
        where: { id: exceptionId },
      });
      await ensureExistingBookingsStillFit(
        transaction,
        bookings.map((booking) => booking.id),
      );
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
  revalidateSchedulingViews();
}

export async function createAvailabilityBlockAction(formData: FormData) {
  const user = await requireScheduler();
  const date = requireFormValue(dateSchema, formData.get("date"), "date");
  const startTime = requireFormValue(
    timeSchema,
    formData.get("startTime"),
    "start time",
  );
  const endTime = requireFormValue(
    timeSchema,
    formData.get("endTime"),
    "end time",
  );
  if (startTime >= endTime) throw new Error("End time must be after start time.");
  const internalNote = z.string().trim().max(1000).optional().parse(
    formData.get("internalNote") ?? undefined,
  );

  await prisma.$transaction(
    async (transaction) => {
      await acquireSchedulingLock(transaction);
      await assertNotBeforeBusinessDate(transaction, date);
      const availability = await getAvailablePeriodsInTransaction(
        transaction,
        date,
      );
      if (
        !availability.availablePeriods.some(
          (period) => startTime >= period.startTime && endTime <= period.endTime,
        )
      ) {
        throw new Error("Only an available period can be blocked.");
      }
      await transaction.availabilityBlock.create({
        data: {
          date: parseScheduleDate(date),
          startTime,
          endTime,
          internalNote: internalNote || null,
          createdById: user.id,
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
  revalidateSchedulingViews();
}

export async function deleteAvailabilityBlockAction(formData: FormData) {
  const user = await requireScheduler();
  const blockId = requireFormValue(
    z.string().min(1).max(64),
    formData.get("blockId"),
    "blocked period",
  );
  await prisma.$transaction(async (transaction) => {
    await acquireSchedulingLock(transaction);
    const deleted = await transaction.availabilityBlock.deleteMany({
      where: {
        id: blockId,
        ...(user.role === UserRole.ADMIN ? {} : { createdById: user.id }),
      },
    });
    if (deleted.count !== 1) {
      throw new Error(
        user.role === UserRole.ADMIN
          ? "Blocked period not found."
          : "You can only remove blocked periods you created.",
      );
    }
  });
  revalidateSchedulingViews();
}

function revalidateSchedulingViews() {
  revalidatePath("/availability");
  revalidatePath("/backoffice/dashboard");
  revalidatePath("/backoffice/bookings");
  revalidatePath("/backoffice/time-slots");
  revalidatePath("/backoffice/settings/operating-hours");
  revalidatePath("/backoffice/settings/special-dates");
}
