import { signOut } from "@/auth";

export function BackofficeLogout() {
  async function logout() {
    "use server";
    await signOut({ redirectTo: "/backoffice/login" });
  }

  return (
    <form action={logout}>
      <button className="admin-exit" type="submit">
        Sign out
      </button>
    </form>
  );
}
