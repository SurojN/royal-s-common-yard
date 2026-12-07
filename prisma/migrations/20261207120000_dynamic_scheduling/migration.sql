CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');

CREATE TABLE "OperatingHours" (
    "id" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "isOpen" BOOLEAN NOT NULL DEFAULT false,
    "openingTime" VARCHAR(5),
    "closingTime" VARCHAR(5),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OperatingHours_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "OperatingHours_dayOfWeek_check" CHECK ("dayOfWeek" BETWEEN 0 AND 6),
    CONSTRAINT "OperatingHours_hours_check" CHECK (
        ("isOpen" = false AND "openingTime" IS NULL AND "closingTime" IS NULL)
        OR
        ("isOpen" = true
            AND "openingTime" IS NOT NULL
            AND "closingTime" IS NOT NULL
            AND "openingTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
            AND "closingTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
            AND "openingTime" < "closingTime")
    )
);

CREATE TABLE "ScheduleException" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "customOpeningTime" VARCHAR(5),
    "customClosingTime" VARCHAR(5),
    "note" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ScheduleException_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ScheduleException_hours_check" CHECK (
        "isClosed"
        OR
        ("customOpeningTime" IS NOT NULL
            AND "customClosingTime" IS NOT NULL
            AND "customOpeningTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
            AND "customClosingTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
            AND "customOpeningTime" < "customClosingTime")
    )
);

CREATE TABLE "ScheduleBreak" (
    "id" TEXT NOT NULL,
    "operatingHoursId" TEXT,
    "scheduleExceptionId" TEXT,
    "startTime" VARCHAR(5) NOT NULL,
    "endTime" VARCHAR(5) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ScheduleBreak_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ScheduleBreak_single_parent_check" CHECK (
        num_nonnulls("operatingHoursId", "scheduleExceptionId") = 1
    ),
    CONSTRAINT "ScheduleBreak_time_check" CHECK (
        "startTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "endTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "startTime" < "endTime"
    )
);

CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "startTime" VARCHAR(5) NOT NULL,
    "endTime" VARCHAR(5) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "internalNote" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Booking_time_check" CHECK (
        "startTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "endTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "startTime" < "endTime"
    )
);

CREATE TABLE "BookingStatusHistory" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "previousStatus" "BookingStatus",
    "newStatus" "BookingStatus" NOT NULL,
    "changedById" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingStatusHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AvailabilityBlock" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "startTime" VARCHAR(5) NOT NULL,
    "endTime" VARCHAR(5) NOT NULL,
    "internalNote" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AvailabilityBlock_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AvailabilityBlock_time_check" CHECK (
        "startTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "endTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "startTime" < "endTime"
    )
);

CREATE TABLE "SchedulingSettings" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kathmandu',
    "defaultDuration" INTEGER NOT NULL DEFAULT 60,
    "minimumDuration" INTEGER NOT NULL DEFAULT 30,
    "maximumDuration" INTEGER NOT NULL DEFAULT 480,
    "durationIncrement" INTEGER NOT NULL DEFAULT 30,
    "bufferMinutes" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SchedulingSettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SchedulingSettings_duration_check" CHECK (
        "minimumDuration" > 0
        AND "maximumDuration" >= "minimumDuration"
        AND "defaultDuration" BETWEEN "minimumDuration" AND "maximumDuration"
        AND "durationIncrement" > 0
        AND "bufferMinutes" >= 0
    )
);

CREATE UNIQUE INDEX "OperatingHours_dayOfWeek_key" ON "OperatingHours"("dayOfWeek");
CREATE INDEX "OperatingHours_isOpen_dayOfWeek_idx" ON "OperatingHours"("isOpen", "dayOfWeek");
CREATE UNIQUE INDEX "ScheduleException_date_key" ON "ScheduleException"("date");
CREATE INDEX "ScheduleException_createdById_idx" ON "ScheduleException"("createdById");
CREATE INDEX "ScheduleException_updatedById_idx" ON "ScheduleException"("updatedById");
CREATE UNIQUE INDEX "ScheduleBreak_operatingHoursId_startTime_key" ON "ScheduleBreak"("operatingHoursId", "startTime");
CREATE UNIQUE INDEX "ScheduleBreak_scheduleExceptionId_startTime_key" ON "ScheduleBreak"("scheduleExceptionId", "startTime");
CREATE INDEX "ScheduleBreak_operatingHoursId_idx" ON "ScheduleBreak"("operatingHoursId");
CREATE INDEX "ScheduleBreak_scheduleExceptionId_idx" ON "ScheduleBreak"("scheduleExceptionId");
CREATE INDEX "Booking_date_status_idx" ON "Booking"("date", "status");
CREATE INDEX "Booking_createdById_idx" ON "Booking"("createdById");
CREATE INDEX "Booking_updatedById_idx" ON "Booking"("updatedById");
CREATE INDEX "BookingStatusHistory_bookingId_createdAt_idx" ON "BookingStatusHistory"("bookingId", "createdAt");
CREATE INDEX "BookingStatusHistory_changedById_idx" ON "BookingStatusHistory"("changedById");
CREATE UNIQUE INDEX "AvailabilityBlock_date_startTime_endTime_key" ON "AvailabilityBlock"("date", "startTime", "endTime");
CREATE INDEX "AvailabilityBlock_date_idx" ON "AvailabilityBlock"("date");
CREATE INDEX "AvailabilityBlock_createdById_idx" ON "AvailabilityBlock"("createdById");
CREATE INDEX "AvailabilityBlock_updatedById_idx" ON "AvailabilityBlock"("updatedById");

ALTER TABLE "ScheduleBreak"
    ADD CONSTRAINT "ScheduleBreak_operatingHoursId_fkey"
        FOREIGN KEY ("operatingHoursId") REFERENCES "OperatingHours"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "ScheduleBreak_scheduleExceptionId_fkey"
        FOREIGN KEY ("scheduleExceptionId") REFERENCES "ScheduleException"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ScheduleException"
    ADD CONSTRAINT "ScheduleException_createdById_fkey"
        FOREIGN KEY ("createdById") REFERENCES "User"("id")
        ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT "ScheduleException_updatedById_fkey"
        FOREIGN KEY ("updatedById") REFERENCES "User"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Booking"
    ADD CONSTRAINT "Booking_createdById_fkey"
        FOREIGN KEY ("createdById") REFERENCES "User"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "Booking_updatedById_fkey"
        FOREIGN KEY ("updatedById") REFERENCES "User"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "BookingStatusHistory"
    ADD CONSTRAINT "BookingStatusHistory_bookingId_fkey"
        FOREIGN KEY ("bookingId") REFERENCES "Booking"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "BookingStatusHistory_changedById_fkey"
        FOREIGN KEY ("changedById") REFERENCES "User"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AvailabilityBlock"
    ADD CONSTRAINT "AvailabilityBlock_createdById_fkey"
        FOREIGN KEY ("createdById") REFERENCES "User"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "AvailabilityBlock_updatedById_fkey"
        FOREIGN KEY ("updatedById") REFERENCES "User"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "SchedulingSettings" ("id", "timezone", "updatedAt")
SELECT
    'main',
    COALESCE((SELECT "timezone" FROM "WebsiteSettings" WHERE "id" = 'main'), 'Asia/Kathmandu'),
    CURRENT_TIMESTAMP
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "OperatingHours" ("id", "dayOfWeek", "isOpen", "openingTime", "closingTime", "updatedAt")
SELECT
    'c' || substr(md5('operating-hours-' || weekday::text), 1, 24),
    weekday,
    false,
    NULL,
    NULL,
    CURRENT_TIMESTAMP
FROM generate_series(0, 6) AS days(weekday)
ON CONFLICT ("dayOfWeek") DO NOTHING;

WITH legacy_dates AS (
    SELECT
        "date",
        MIN("startTime") AS "openingTime",
        MAX("endTime") AS "closingTime",
        MIN("createdById") AS "createdById",
        MIN("createdAt") AS "createdAt",
        MAX("updatedAt") AS "updatedAt"
    FROM "TimeSlot"
    GROUP BY "date"
)
INSERT INTO "ScheduleException" (
    "id", "date", "isClosed", "customOpeningTime", "customClosingTime",
    "note", "createdById", "createdAt", "updatedAt"
)
SELECT
    'c' || substr(md5('legacy-schedule-' || "date"::text), 1, 24),
    "date",
    false,
    "openingTime",
    "closingTime",
    'Migrated legacy time slots. Unlisted gaps remain unavailable.',
    "createdById",
    "createdAt",
    "updatedAt"
FROM legacy_dates
ON CONFLICT ("date") DO NOTHING;

WITH ordered_slots AS (
    SELECT
        "date",
        "startTime",
        MAX("endTime") OVER (
            PARTITION BY "date"
            ORDER BY "startTime", "endTime"
            ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
        ) AS "previousEnd"
    FROM "TimeSlot"
),
legacy_gaps AS (
    SELECT "date", "previousEnd" AS "startTime", "startTime" AS "endTime"
    FROM ordered_slots
    WHERE "previousEnd" < "startTime"
)
INSERT INTO "ScheduleBreak" (
    "id", "scheduleExceptionId", "startTime", "endTime", "updatedAt"
)
SELECT
    'c' || substr(md5('legacy-gap-' || legacy_gaps."date"::text || legacy_gaps."startTime"), 1, 24),
    exception."id",
    legacy_gaps."startTime",
    legacy_gaps."endTime",
    CURRENT_TIMESTAMP
FROM legacy_gaps
JOIN "ScheduleException" AS exception ON exception."date" = legacy_gaps."date"
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "Booking" (
    "id", "date", "startTime", "endTime", "status", "internalNote",
    "createdById", "updatedById", "createdAt", "updatedAt"
)
SELECT
    "id", "date", "startTime", "endTime", 'CONFIRMED',
    "internalNote", "createdById", "updatedById", "createdAt", "updatedAt"
FROM "TimeSlot"
WHERE "status" = 'BOOKED'
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "AvailabilityBlock" (
    "id", "date", "startTime", "endTime", "internalNote",
    "createdById", "updatedById", "createdAt", "updatedAt"
)
SELECT
    "id", "date", "startTime", "endTime",
    COALESCE("internalNote", 'Migrated from an unavailable legacy time slot.'),
    "createdById", "updatedById", "createdAt", "updatedAt"
FROM "TimeSlot"
WHERE "status" = 'UNAVAILABLE'
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "BookingStatusHistory" (
    "id", "bookingId", "previousStatus", "newStatus", "changedById", "note", "createdAt"
)
SELECT
    history."id",
    history."timeSlotId",
    CASE
        WHEN history."previousStatus" IS NULL THEN NULL
        WHEN history."previousStatus" = 'BOOKED' THEN 'CONFIRMED'::"BookingStatus"
        ELSE NULL
    END,
    CASE
        WHEN history."newStatus" = 'BOOKED' THEN 'CONFIRMED'::"BookingStatus"
        ELSE 'CANCELLED'::"BookingStatus"
    END,
    history."changedById",
    history."note",
    history."createdAt"
FROM "SlotStatusHistory" AS history
JOIN "Booking" AS booking ON booking."id" = history."timeSlotId"
WHERE history."previousStatus" = 'BOOKED'
   OR history."newStatus" = 'BOOKED'
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "BookingStatusHistory" (
    "id", "bookingId", "previousStatus", "newStatus", "changedById", "note", "createdAt"
)
SELECT
    'c' || substr(md5('legacy-booking-history-' || slot."id"), 1, 24),
    slot."id",
    NULL,
    'CONFIRMED',
    slot."createdById",
    COALESCE(slot."internalNote", 'Migrated from a booked legacy time slot.'),
    slot."createdAt"
FROM "TimeSlot" AS slot
WHERE slot."status" = 'BOOKED'
  AND NOT EXISTS (
      SELECT 1
      FROM "BookingStatusHistory" AS history
      WHERE history."bookingId" = slot."id"
  )
ON CONFLICT ("id") DO NOTHING;
