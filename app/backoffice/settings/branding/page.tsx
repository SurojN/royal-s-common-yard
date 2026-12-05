import Link from "next/link";
import { UserRole } from "@prisma/client";
import { requireRole } from "@/lib/permissions";
import { getBrandingSettings } from "@/lib/branding";
import { BrandingForm } from "./branding-form";

export default async function BrandingSettingsPage() {
  await requireRole(UserRole.ADMIN);
  const settings = await getBrandingSettings();

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <Link className="admin-brand" href="/">
          {settings.businessName}
        </Link>
        <Link className="admin-exit" href="/">
          View website <span aria-hidden="true">↗</span>
        </Link>
      </header>
      <div className="admin-content">
        <nav className="admin-breadcrumb" aria-label="Breadcrumb">
          <Link href="/backoffice/dashboard">Backoffice</Link>
          <span>/</span>
          <span>Branding</span>
        </nav>
        <div className="admin-heading">
          <div>
            <p className="eyebrow">Website settings</p>
            <h1>Branding</h1>
          </div>
          <span className="admin-role">
            Administrator · {settings.businessName}
          </span>
        </div>
        <p className="admin-intro">
          Manage the identity used across your website, page titles, and search
          previews.
        </p>
        <BrandingForm values={settings} />
      </div>
    </main>
  );
}
