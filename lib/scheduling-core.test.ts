import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bookingConflictsWith,
  calculateAvailability,
  validateBookingDuration,
  type DailyAvailabilityInput,
} from "./scheduling-core";

function availabilityInput(
  overrides: Partial<DailyAvailabilityInput> = {},
): DailyAvailabilityInput {
  return {
    date: "2026-12-08",
    weekday: 2,
    operatingHours: {
      isOpen: true,
      openingTime: "08:00",
      closingTime: "20:00",
      breaks: [],
    },
    exception: null,
    bookings: [],
    blocks: [],
    bufferMinutes: 0,
    minimumDuration: 30,
    maximumDuration: 480,
    durationIncrement: 30,
    ...overrides,
  };
}

test("availability is split around bookings and buffer on both sides", () => {
  const result = calculateAvailability(
    availabilityInput({
      bufferMinutes: 15,
      bookings: [
        {
          id: "booking-1",
          startTime: "10:00",
          endTime: "12:00",
          status: "CONFIRMED",
        },
      ],
    }),
  );

  assert.deepEqual(result.periods, [
    { startTime: "08:00", endTime: "09:45", status: "AVAILABLE" },
    { startTime: "09:45", endTime: "10:00", status: "UNAVAILABLE" },
    {
      startTime: "10:00",
      endTime: "12:00",
      status: "BOOKED",
      bookingId: "booking-1",
    },
    { startTime: "12:00", endTime: "12:15", status: "UNAVAILABLE" },
    { startTime: "12:15", endTime: "20:00", status: "AVAILABLE" },
  ]);
});

test("breaks, manual blocks, and date overrides partition availability", () => {
  const result = calculateAvailability(
    availabilityInput({
      operatingHours: {
        isOpen: false,
        openingTime: null,
        closingTime: null,
        breaks: [],
      },
      exception: {
        isClosed: false,
        customOpeningTime: "09:00",
        customClosingTime: "13:00",
        breaks: [{ startTime: "10:00", endTime: "10:30" }],
      },
      blocks: [{ startTime: "11:00", endTime: "12:00" }],
    }),
  );

  assert.deepEqual(
    result.periods.map(({ startTime, endTime, status }) => ({
      startTime,
      endTime,
      status,
    })),
    [
      { startTime: "09:00", endTime: "10:00", status: "AVAILABLE" },
      { startTime: "10:00", endTime: "10:30", status: "BREAK" },
      { startTime: "10:30", endTime: "11:00", status: "AVAILABLE" },
      { startTime: "11:00", endTime: "12:00", status: "UNAVAILABLE" },
      { startTime: "12:00", endTime: "13:00", status: "AVAILABLE" },
    ],
  );
});

test("periods shorter than the minimum valid duration are not bookable", () => {
  const result = calculateAvailability(
    availabilityInput({
      operatingHours: {
        isOpen: true,
        openingTime: "08:00",
        closingTime: "09:00",
        breaks: [{ startTime: "08:00", endTime: "08:45" }],
      },
      minimumDuration: 30,
      maximumDuration: 60,
      durationIncrement: 45,
    }),
  );

  assert.deepEqual(result.periods, [
    { startTime: "08:00", endTime: "08:45", status: "BREAK" },
    { startTime: "08:45", endTime: "09:00", status: "UNAVAILABLE" },
  ]);
  assert.deepEqual(result.availablePeriods, []);
});

test("closed dates expose no availability but retain confirmed booking periods", () => {
  const result = calculateAvailability(
    availabilityInput({
      operatingHours: {
        isOpen: false,
        openingTime: null,
        closingTime: null,
        breaks: [],
      },
      bookings: [
        {
          id: "booking-2",
          startTime: "10:00",
          endTime: "11:00",
          status: "CONFIRMED",
        },
      ],
    }),
  );

  assert.equal(result.isOpen, false);
  assert.deepEqual(result.availablePeriods, []);
  assert.deepEqual(result.periods, [
    {
      startTime: "10:00",
      endTime: "11:00",
      status: "BOOKED",
      bookingId: "booking-2",
    },
  ]);
});

test("cancelled bookings release their periods", () => {
  const result = calculateAvailability(
    availabilityInput({
      bookings: [
        {
          id: "cancelled-booking",
          startTime: "10:00",
          endTime: "12:00",
          status: "CANCELLED",
        },
      ],
    }),
  );

  assert.deepEqual(result.periods, [
    { startTime: "08:00", endTime: "20:00", status: "AVAILABLE" },
  ]);
});

test("booking conflicts include exactly the configured gap", () => {
  const existing = { startTime: "10:00", endTime: "11:00" };
  assert.equal(
    bookingConflictsWith(
      { startTime: "11:14", endTime: "12:14" },
      existing,
      15,
    ),
    true,
  );
  assert.equal(
    bookingConflictsWith(
      { startTime: "11:15", endTime: "12:15" },
      existing,
      15,
    ),
    false,
  );
  assert.equal(
    bookingConflictsWith(
      { startTime: "08:45", endTime: "09:45" },
      existing,
      15,
    ),
    false,
  );
  assert.equal(
    bookingConflictsWith(
      { startTime: "08:46", endTime: "09:46" },
      existing,
      15,
    ),
    true,
  );
});

test("booking duration enforces minimum, maximum, and increments", () => {
  const settings = {
    minimumDuration: 30,
    maximumDuration: 180,
    durationIncrement: 30,
  };
  validateBookingDuration("10:00", "10:30", settings);
  assert.throws(
    () => validateBookingDuration("10:00", "10:15", settings),
    /minimum duration/,
  );
  assert.throws(
    () => validateBookingDuration("10:00", "10:45", settings),
    /increment/,
  );
  assert.throws(
    () => validateBookingDuration("10:00", "14:00", settings),
    /maximum duration/,
  );
});
