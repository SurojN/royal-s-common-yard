"use server";

import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn } from "@/auth";

export type LoginState = Readonly<{ error: string | null }>;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
});

export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Enter a valid email address and password." };
  }

  try {
    await signIn("credentials", {
      ...parsed.data,
      redirectTo: "/backoffice/settings/branding",
    });
    return { error: null };
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        return { error: "Email or password is incorrect." };
      }

      const cause = error.cause;
      const nestedCause =
        cause && typeof cause === "object" && "err" in cause
          ? cause.err
          : cause;
      console.error("Auth.js credentials callback failed", {
        type: error.type,
        causeName:
          nestedCause instanceof Error ? nestedCause.name : "UnknownError",
      });
      return { error: "Sign-in is temporarily unavailable. Please try again." };
    }

    if (error instanceof Error && error.name === "Error") {
      console.error("Unexpected credentials sign-in failure", {
        name: error.name,
      });
    }
    throw error;
  }
}
