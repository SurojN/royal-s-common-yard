import { getBrandingSettings } from "@/lib/branding";
import { LoginForm } from "./login-form";

export default async function BackofficeLoginPage() {
  const brand = await getBrandingSettings();

  return (
    <main className="login-page">
      <div>
        <p className="eyebrow">{brand.businessName} · Backoffice</p>
        <LoginForm />
      </div>
    </main>
  );
}
