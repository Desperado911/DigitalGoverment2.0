"use client";

import { LoginForm } from "@/features/auth";

export default function LoginPage() {
  return (
    <div className="flex min-h-[75dvh] items-center justify-center px-1 py-10">
      <div className="login-card w-full max-w-[420px] rounded-3xl border border-border bg-panel p-7 sm:p-9">
        <div className="mb-8 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-muted text-sm font-semibold" aria-hidden="true">FR</span><span className="text-sm font-medium tracking-tight">Family Rehab</span></div>
        <h1 className="text-3xl font-semibold tracking-tight">С возвращением</h1>
        <p className="mt-2 mb-7 text-sm leading-relaxed text-muted-foreground">
          Войдите в рабочее пространство центра.
        </p>
        <LoginForm />
      </div>
    </div>
  );
}
