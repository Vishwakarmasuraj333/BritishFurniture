"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";

function ResetForm() {
  const sp = useSearchParams();
  const router = useRouter();
  const token = sp.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Unable to reset password.");
      return;
    }
    setDone(true);
    setTimeout(() => router.push("/account/login"), 1500);
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14 bf-animate-fade-in">
      <div className="bg-paper border border-border rounded-3xl p-8 sm:p-10 space-y-5 shadow-xs">
        <div className="w-11 h-11 rounded-2xl bg-burgundy-soft text-burgundy flex items-center justify-center">
          <KeyRound className="w-5 h-5" />
        </div>
        <h1 className="font-serif text-3xl font-semibold text-charcoal">Set New Password</h1>
        {done ? (
          <p className="text-sm text-sage bg-linen border border-border rounded-xl p-4">
            Password updated! Redirecting to sign in…
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password (min 8 chars, 1 uppercase, 1 number)"
              className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
            />
            {error && <p className="text-xs text-burgundy font-medium">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-burgundy text-paper py-3 text-sm font-semibold hover:bg-burgundy-dark"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-stone">Loading…</div>}>
      <ResetForm />
    </Suspense>
  );
}
