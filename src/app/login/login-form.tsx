"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = { error: null, email: "" };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-bold">
          E-posta
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          className="h-12 rounded-xl border border-line bg-card px-4 outline-none focus:border-ink-soft focus:ring-2 focus:ring-[#D6C8EE]"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-bold">
          Şifre
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 rounded-xl border border-line bg-card px-4 outline-none focus:border-ink-soft focus:ring-2 focus:ring-[#D6C8EE]"
        />
      </div>

      {state.error && (
        <p role="alert" className="font-hand text-xl text-rose-ink">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-xl bg-ink font-bold text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Defter açılıyor…" : "Giriş yap"}
      </button>
    </form>
  );
}
