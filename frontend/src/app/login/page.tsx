"use client";

import { LoginForm } from "@/features/auth";

export default function LoginPage() {
  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm border border-border bg-panel p-6">
        <h1 className="font-serif text-2xl font-semibold">Вход</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">
          Family Rehab — система для персонала центра.
        </p>
        <LoginForm />
      </div>
    </div>
  );
}
