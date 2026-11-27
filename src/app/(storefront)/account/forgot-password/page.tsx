"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      setMessage(
        json.data?.message ??
          "If an account exists for that email, a reset link has been sent."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14 bf-animate-fade-in">
      <div className="bg-paper border border-border rounded-3xl p-8 sm:p-10 space-y-5 shadow-xs">
        <div className="w-11 h-11 rounded-2xl bg-burgundy-soft text-burgundy flex items-center justify-center">
          <Mail className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-serif text-3xl font-semibold text-charcoal">Reset Password</h1>
          <p className="text-sm text-stone mt-1">
            Enter your email address and we will send password recovery instructions.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.co.uk"
            className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-burgundy text-paper py-3 text-sm font-semibold hover:bg-burgundy-dark disabled:opacity-50"
          >
            {loading ? "Sending…" : "Send Reset Link"}
          </button>
        </form>
        {message && (
          <p className="text-xs text-sage bg-linen border border-border p-3.5 rounded-xl">{message}</p>
        )}
        <Link href="/account/login" className="block text-xs text-burgundy font-semibold hover:underline">
          ← Back to Sign In
        </Link>
      </div>
    </div>
  );
}
