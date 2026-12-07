import { redirect } from "next/navigation";

export default function LegacyTimeSlotsPage() {
  redirect("/backoffice/bookings");
}
