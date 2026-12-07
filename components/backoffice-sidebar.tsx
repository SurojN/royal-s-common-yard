"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type BackofficeSection =
  | "dashboard"
  | "posts"
  | "bookings"
  | "operating-hours"
  | "special-dates"
  | "branding";

type BackofficeSidebarProps = {
  readonly isAdmin: boolean;
};

const workspaceLinks = [
  { section: "dashboard", href: "/backoffice/dashboard", label: "Overview" },
  { section: "posts", href: "/backoffice/posts", label: "Posts" },
  { section: "bookings", href: "/backoffice/bookings", label: "Bookings" },
] as const;

function getActiveSection(pathname: string): BackofficeSection {
  if (pathname === "/backoffice/dashboard") return "dashboard";
  if (pathname.startsWith("/backoffice/posts")) return "posts";
  if (
    pathname.startsWith("/backoffice/bookings") ||
    pathname.startsWith("/backoffice/time-slots")
  ) {
    return "bookings";
  }
  if (pathname.startsWith("/backoffice/settings/operating-hours")) {
    return "operating-hours";
  }
  if (pathname.startsWith("/backoffice/settings/special-dates")) {
    return "special-dates";
  }
  return "branding";
}

export function BackofficeSidebar({ isAdmin }: BackofficeSidebarProps) {
  const pathname = usePathname();
  const activeSection = getActiveSection(pathname);

  return (
    <aside aria-label="Backoffice navigation" className="admin-sidebar">
      <p className="eyebrow">Workspace</p>
      {workspaceLinks.map(({ section, href, label }) => (
        <Link
          aria-current={activeSection === section ? "page" : undefined}
          className={activeSection === section ? "sidebar-active" : undefined}
          href={href}
          key={section}
        >
          {label}
        </Link>
      ))}
      {isAdmin && (
        <>
          <p className="eyebrow sidebar-section">Admin</p>
          <Link
            aria-current={activeSection === "operating-hours" ? "page" : undefined}
            className={
              activeSection === "operating-hours" ? "sidebar-active" : undefined
            }
            href="/backoffice/settings/operating-hours"
          >
            Operating hours
          </Link>
          <Link
            aria-current={activeSection === "special-dates" ? "page" : undefined}
            className={
              activeSection === "special-dates" ? "sidebar-active" : undefined
            }
            href="/backoffice/settings/special-dates"
          >
            Special dates
          </Link>
          <Link
            aria-current={activeSection === "branding" ? "page" : undefined}
            className={
              activeSection === "branding" ? "sidebar-active" : undefined
            }
            href="/backoffice/settings/branding"
          >
            Branding
          </Link>
        </>
      )}
    </aside>
  );
}
