import { signIn } from "@/auth";
import { getBrandingSettings } from "@/lib/branding";

export default async function BackofficeLoginPage() {
  const brand = await getBrandingSettings();
  async function login(formData: FormData) {
    "use server";
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/backoffice/settings/branding",
    });
  }

  return (
    <main className="login-page">
      <form action={login} className="login-panel">
        <p className="eyebrow">{brand.businessName} · Backoffice</p>
        <h1>Sign in</h1>
        <label className="form-field">
          <span>Email</span>
          <input autoComplete="username" name="email" required type="email" />
        </label>
        <label className="form-field">
          <span>Password</span>
          <input
            autoComplete="current-password"
            name="password"
            required
            type="password"
          />
        </label>
        <button className="button button-dark" type="submit">
          Continue
        </button>
      </form>
    </main>
  );
}
