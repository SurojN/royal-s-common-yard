"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, action, isPending] = useActionState(loginAction, initialState);

  return (
    <form action={action} className="login-panel">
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
      {state.error && (
        <p aria-live="assertive" className="form-error" role="alert">
          {state.error}
        </p>
      )}
      <button className="button button-dark" disabled={isPending} type="submit">
        {isPending ? "Signing in…" : "Continue"}
      </button>
    </form>
  );
}
