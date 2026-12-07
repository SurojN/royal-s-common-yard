"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type BackofficeSection = "dashboard" | "posts" | "time-slots" | "branding";

type BackofficeSidebarProps = {
  readonly isAdmin: boolean;
};

const workspaceLinks = [
  { section: "dashboard", href: "/backoffice/dashboard", label: "Overview" },
  { section: "posts", href: "/backoffice/posts", label: "Posts" },
  { section: "time-slots", href: "/backoffice/time-slots", label: "Time slots" },
] as const;

export function BackofficeSidebar({ isAdmin }: BackofficeSidebarProps) {
  const pathname = usePathname();
  const activeSection: BackofficeSection =
    pathname === "/backoffice/dashboard"
      ? "dashboard"
      : pathname.startsWith("/backoffice/posts")
        ? "posts"
        : pathname === "/backoffice/time-slots"
          ? "time-slots"
          : "branding";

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
