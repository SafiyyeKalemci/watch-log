import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Giriş · watch-log" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="paper-dots relative w-full max-w-sm rounded-2xl border border-line px-8 pb-8 pt-10">
        <span
          aria-hidden
          className="washi -top-2.5 left-8 w-28 -rotate-3 bg-[#F5C6D1]"
        />
        <span
          aria-hidden
          className="washi -top-2 right-10 w-20 rotate-[4deg] bg-[#CDE8D5]"
        />

        <Link href="/" className="font-serif text-3xl tracking-tight">
          watch-log
        </Link>
        <p className="mb-8 font-hand text-2xl text-rose-ink">
          defterini aç
        </p>

        <LoginForm />
      </div>
    </main>
  );
}
