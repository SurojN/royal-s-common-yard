import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

export async function requireRole(role: UserRole) {
  const session = await auth();
  if (!session?.user?.id) redirect("/backoffice/login");
  if (session.user.role !== role) redirect("/backoffice/dashboard");
  return session.user;
}

export async function requireStaff() {
  const session = await auth();
  if (!session?.user?.id) redirect("/backoffice/login");
  return session.user;
}
