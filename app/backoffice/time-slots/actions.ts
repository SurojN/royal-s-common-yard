"use server";

import { SlotStatus, UserRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const slotSchema = z.object({
  date: z.iso.date(),
  startTime: z.string().regex(timePattern),
  endTime: z.string().regex(timePattern),
});

export async function createSlotAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const parsed = slotSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || parsed.data.startTime >= parsed.data.endTime)
    throw new Error("Choose a valid date and time range.");

  const date = new Date(`${parsed.data.date}T00:00:00.000Z`);
  await prisma.$transaction(
    async (transaction) => {
      const sameDay = await transaction.timeSlot.findMany({
        where: { date },
        select: { startTime: true, endTime: true },
      });
      const overlaps = sameDay.some(
        (slot) =>
          parsed.data.startTime < slot.endTime &&
          parsed.data.endTime > slot.startTime,
      );
      if (overlaps) throw new Error("This time overlaps an existing slot.");

      const slot = await transaction.timeSlot.create({
        data: {
          date,
          startTime: parsed.data.startTime,
          endTime: parsed.data.endTime,
          createdById: session.user.id,
          history: {
            create: {
              newStatus: SlotStatus.AVAILABLE,
              changedById: session.user.id,
            },
          },
        },
      });
      return slot;
    },
    { isolationLevel: "Serializable" },
  );

  revalidatePath("/availability");
  revalidatePath("/backoffice/dashboard");
  revalidatePath("/backoffice/time-slots");
}

export async function updateSlotStatusAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const slotId = z.string().cuid().parse(formData.get("slotId"));
  const nextStatus = z.nativeEnum(SlotStatus).parse(formData.get("status"));
  const note = z
    .string()
    .trim()
    .max(1000)
    .optional()
    .parse(formData.get("note") || undefined);
  if (
    nextStatus === SlotStatus.UNAVAILABLE &&
    session.user.role !== UserRole.ADMIN
  ) {
    throw new Error("Only administrators can mark time unavailable.");
  }

  await prisma.$transaction(
    async (transaction) => {
      const current = await transaction.timeSlot.findUnique({
        where: { id: slotId },
        select: { status: true },
      });
      if (!current) throw new Error("Time slot not found.");
      if (current.status === nextStatus)
        throw new Error("This time slot already has that status.");

      const changed = await transaction.timeSlot.updateMany({
        where: { id: slotId, status: current.status },
        data: {
          status: nextStatus,
          internalNote: note ?? undefined,
          updatedById: session.user.id,
        },
      });
      if (changed.count !== 1)
        throw new Error(
          "This time slot was updated by someone else. Refresh and retry.",
        );
      await transaction.slotStatusHistory.create({
        data: {
          timeSlotId: slotId,
          previousStatus: current.status,
          newStatus: nextStatus,
          changedById: session.user.id,
          note,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );

  revalidatePath("/availability");
  revalidatePath("/backoffice/dashboard");
  revalidatePath("/backoffice/time-slots");
}
