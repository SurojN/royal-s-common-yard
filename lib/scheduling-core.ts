export type BookingStatus = "CONFIRMED" | "CANCELLED";
export type PeriodStatus = "AVAILABLE" | "BOOKED" | "UNAVAILABLE" | "BREAK";

export type TimeRange = {
  startTime: string;
  endTime: string;
};

export type AvailabilityPeriod = TimeRange & {
  status: PeriodStatus;
  bookingId?: string;
};

export type DailyAvailabilityInput = {
  date: string;
  weekday: number;
  operatingHours: {
    isOpen: boolean;
    openingTime: string | null;
    closingTime: string | null;
    breaks: TimeRange[];
  } | null;
  exception: {
    isClosed: boolean;
    customOpeningTime: string | null;
    customClosingTime: string | null;
    breaks: TimeRange[];
  } | null;
  bookings: (TimeRange & { id: string; status: BookingStatus })[];
  blocks: TimeRange[];
  bufferMinutes: number;
  minimumDuration: number;
  maximumDuration: number;
  durationIncrement: number;
};

export type AvailabilityResult = {
  date: string;
  isOpen: boolean;
  openingTime: string | null;
  closingTime: string | null;
  periods: AvailabilityPeriod[];
  availablePeriods: TimeRange[];
};

export class SchedulingValidationError extends Error {}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function timeToMinutes(time: string): number {
  if (!TIME_PATTERN.test(time)) {
    throw new Error(`Invalid time: ${time}`);
  }
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1439) {
    throw new Error(`Invalid time in minutes: ${minutes}`);
  }
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
    minutes % 60,
  ).padStart(2, "0")}`;
}

function isValidRange(range: TimeRange) {
  return (
    TIME_PATTERN.test(range.startTime) &&
    TIME_PATTERN.test(range.endTime) &&
    range.startTime < range.endTime
  );
}

function overlaps(left: TimeRange, right: TimeRange) {
  return left.startTime < right.endTime && left.endTime > right.startTime;
}

type OccupiedRange = TimeRange & {
  status: PeriodStatus;
  bookingId?: string;
};

function getOperatingWindow(input: DailyAvailabilityInput) {
  const recurring = input.operatingHours;
  const exception = input.exception;
  if (exception) {
    if (exception.isClosed) {
      return { isOpen: false, openingTime: null, closingTime: null };
    }
    return {
      isOpen: true,
      openingTime: exception.customOpeningTime,
      closingTime: exception.customClosingTime,
    };
  }
  if (!recurring?.isOpen) {
    return { isOpen: false, openingTime: null, closingTime: null };
  }
  return {
    isOpen: true,
    openingTime: recurring.openingTime,
    closingTime: recurring.closingTime,
  };
}

function getConfirmedBookings(input: DailyAvailabilityInput) {
  return input.bookings.filter(
    (booking) => booking.status === "CONFIRMED" && isValidRange(booking),
  );
}

function getOccupiedRanges(
  input: DailyAvailabilityInput,
  openingMinutes: number,
  closingMinutes: number,
): OccupiedRange[] {
  const breaks = (input.exception
    ? input.exception.breaks
    : input.operatingHours?.breaks ?? []
  )
    .filter(isValidRange)
    .map((range) => ({ ...range, status: "BREAK" as const }));
  const blocks = input.blocks
    .filter(isValidRange)
    .map((range) => ({ ...range, status: "UNAVAILABLE" as const }));
  const bookings = getConfirmedBookings(input).map((booking) => ({
    startTime: booking.startTime,
    endTime: booking.endTime,
    status: "BOOKED" as const,
    bookingId: booking.id,
  }));
  const buffers = input.bufferMinutes > 0
    ? getConfirmedBookings(input).flatMap((booking) => {
        const bookingStart = timeToMinutes(booking.startTime);
        const bookingEnd = timeToMinutes(booking.endTime);
        const beforeStart = Math.max(openingMinutes, bookingStart - input.bufferMinutes);
        const afterEnd = Math.min(closingMinutes, bookingEnd + input.bufferMinutes);
        return [
          beforeStart < bookingStart
            ? {
                startTime: minutesToTime(beforeStart),
                endTime: minutesToTime(bookingStart),
                status: "UNAVAILABLE" as const,
              }
            : null,
          bookingEnd < afterEnd
            ? {
                startTime: minutesToTime(bookingEnd),
                endTime: minutesToTime(afterEnd),
                status: "UNAVAILABLE" as const,
              }
            : null,
        ];
      }).filter((range) => range !== null)
    : [];
  return [...breaks, ...blocks, ...bookings, ...buffers];
}

function getBoundaries(
  openingTime: string,
  closingTime: string,
  ranges: OccupiedRange[],
) {
  const openingMinutes = timeToMinutes(openingTime);
  const closingMinutes = timeToMinutes(closingTime);
  const boundaries = new Set([openingTime, closingTime]);
  for (const range of ranges) {
    const start = Math.max(openingMinutes, timeToMinutes(range.startTime));
    const end = Math.min(closingMinutes, timeToMinutes(range.endTime));
    if (start >= end) continue;
    boundaries.add(minutesToTime(start));
    boundaries.add(minutesToTime(end));
  }
  return [...boundaries].sort((a, b) => a.localeCompare(b));
}

function getPeriodStatus(ranges: OccupiedRange[], period: TimeRange) {
  const covering = ranges.filter((range) => overlaps(range, period));
  if (covering.some((range) => range.status === "BOOKED")) return "BOOKED";
  if (covering.some((range) => range.status === "BREAK")) return "BREAK";
  if (covering.some((range) => range.status === "UNAVAILABLE")) {
    return "UNAVAILABLE";
  }
  return "AVAILABLE";
}

function getBookingId(ranges: OccupiedRange[], period: TimeRange) {
  return ranges.find(
    (range) =>
      range.status === "BOOKED" &&
      range.bookingId &&
      overlaps(range, period),
  )?.bookingId;
}

function appendPeriod(
  periods: AvailabilityPeriod[],
  period: AvailabilityPeriod,
) {
  const last = periods.at(-1);
  if (
    last?.status === period.status &&
    last.endTime === period.startTime &&
    last.bookingId === period.bookingId
  ) {
    last.endTime = period.endTime;
    return;
  }
  periods.push(period);
}

function getOutOfHoursBookings(
  input: DailyAvailabilityInput,
  openingTime: string,
  closingTime: string,
) {
  return getConfirmedBookings(input)
    .filter(
      (booking) =>
        booking.startTime < openingTime || booking.endTime > closingTime,
    )
    .map((booking) => ({
      startTime: booking.startTime,
      endTime: booking.endTime,
      status: "BOOKED" as const,
      bookingId: booking.id,
    }));
}

export function calculateAvailability(
  input: DailyAvailabilityInput,
): AvailabilityResult {
  const window = getOperatingWindow(input);
  if (!window.isOpen || !window.openingTime || !window.closingTime) {
    const bookedPeriods = getConfirmedBookings(input)
      .map((booking) => ({
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: "BOOKED" as const,
        bookingId: booking.id,
      }))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    return {
      date: input.date,
      isOpen: false,
      openingTime: null,
      closingTime: null,
      periods: bookedPeriods,
      availablePeriods: [],
    };
  }

  const openingMinutes = timeToMinutes(window.openingTime);
  const closingMinutes = timeToMinutes(window.closingTime);
  if (openingMinutes >= closingMinutes) {
    throw new Error(`Invalid operating hours for ${input.date}.`);
  }

  const ranges = getOccupiedRanges(input, openingMinutes, closingMinutes);
  const boundaries = getBoundaries(
    window.openingTime,
    window.closingTime,
    ranges,
  );
  const periods: AvailabilityPeriod[] = [];
  const firstValidDuration =
    input.durationIncrement > 0
      ? Math.ceil(input.minimumDuration / input.durationIncrement) *
        input.durationIncrement
      : Number.POSITIVE_INFINITY;
  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const startTime = boundaries[index];
    const endTime = boundaries[index + 1];
    const timeRange = { startTime, endTime };
    const rawStatus = getPeriodStatus(ranges, timeRange);
    const hasValidDuration =
      timeToMinutes(endTime) - timeToMinutes(startTime) >= firstValidDuration &&
      firstValidDuration <= input.maximumDuration;
    const status =
      rawStatus === "AVAILABLE" && !hasValidDuration
        ? "UNAVAILABLE"
        : rawStatus;
    const bookingId = getBookingId(ranges, timeRange);
    appendPeriod(periods, {
      ...timeRange,
      status,
      ...(bookingId ? { bookingId } : {}),
    });
  }

  const outOfHoursBookings = getOutOfHoursBookings(
    input,
    window.openingTime,
    window.closingTime,
  );
  const allPeriods = [...periods, ...outOfHoursBookings].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  );

  return {
    date: input.date,
    isOpen: true,
    openingTime: window.openingTime,
    closingTime: window.closingTime,
    periods: allPeriods,
    availablePeriods: periods
      .filter((period) => period.status === "AVAILABLE")
      .map(({ startTime, endTime }) => ({ startTime, endTime })),
  };
}

export function validateBookingDuration(
  startTime: string,
  endTime: string,
  settings: {
    minimumDuration: number;
    maximumDuration: number;
    durationIncrement: number;
  },
) {
  if (!TIME_PATTERN.test(startTime) || !TIME_PATTERN.test(endTime)) {
    throw new SchedulingValidationError("Choose valid start and end times.");
  }
  const duration = timeToMinutes(endTime) - timeToMinutes(startTime);
  if (duration <= 0) {
    throw new SchedulingValidationError("End time must be after start time.");
  }
  if (duration < settings.minimumDuration) {
    throw new SchedulingValidationError(
      "The booking is shorter than the minimum duration.",
    );
  }
  if (duration > settings.maximumDuration) {
    throw new SchedulingValidationError(
      "The booking exceeds the maximum duration.",
    );
  }
  if (duration % settings.durationIncrement !== 0) {
    throw new SchedulingValidationError(
      "The booking duration does not match the configured increment.",
    );
  }
}

export function bookingConflictsWith(
  candidate: TimeRange,
  existing: TimeRange,
  bufferMinutes: number,
) {
  if (!isValidRange(candidate) || !isValidRange(existing)) {
    throw new SchedulingValidationError("Cannot compare invalid time ranges.");
  }
  if (overlaps(candidate, existing)) return true;

  const candidateStart = timeToMinutes(candidate.startTime);
  const candidateEnd = timeToMinutes(candidate.endTime);
  const existingStart = timeToMinutes(existing.startTime);
  const existingEnd = timeToMinutes(existing.endTime);
  return candidateStart >= existingEnd
    ? candidateStart - existingEnd < bufferMinutes
    : existingStart - candidateEnd < bufferMinutes;
}
