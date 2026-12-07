import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { UserRole } from "@prisma/client";
import { BackofficeLogout } from "@/components/backoffice-logout";
import { BackofficeSidebar } from "@/components/backoffice-sidebar";
import { getBrandingSettings } from "@/lib/branding";
import { requireStaff } from "@/lib/permissions";

export default async function BackofficeWorkspaceLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const brand = await getBrandingSettings();

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <Link className="admin-brand" href="/">
          {brand.businessName}
        </Link>
        <nav aria-label="Workspace actions" className="admin-topbar-actions">
          <Link className="admin-exit" href="/">
            View website <span aria-hidden="true">↗</span>
          </Link>
          <BackofficeLogout />
        </nav>
      </header>
      <div className="admin-layout">
        <Suspense fallback={<SidebarFallback />}>
          <WorkspaceSidebar />
        </Suspense>
        <div className="backoffice-content">{children}</div>
      </div>
    </main>
  );
}

async function WorkspaceSidebar() {
  await connection();
  const user = await requireStaff();

  return <BackofficeSidebar isAdmin={user.role === UserRole.ADMIN} />;
}

function SidebarFallback() {
  return (
    <aside aria-busy="true" className="admin-sidebar">
      <p className="eyebrow">Workspace</p>
      <span>Loading navigation…</span>
    </aside>
  );
}
