"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser, refreshCart, notify } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Sign-in failed.");
        return;
      }
      await refreshUser();
      await refreshCart();
      notify("Signed in successfully.", "success");
      const role = json.data.user.roleCode;
      router.push(role && role !== "CUSTOMER" ? "/admin" : "/account");
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 bf-animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-paper border border-border rounded-3xl overflow-hidden shadow-sm">
        <div className="lg:col-span-5 bg-ivory text-charcoal p-8 sm:p-10 flex flex-col justify-between space-y-6 border-b lg:border-b-0 lg:border-r border-border">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-burgundy text-white flex items-center justify-center shadow-2xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold">
              British Furniture Account
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal leading-tight">
              Welcome Back to Your Workspace Portal
            </h1>
            <p className="text-xs sm:text-sm text-stone leading-relaxed">
              Manage saved UK delivery addresses, download VAT order confirmations, track deliveries, and keep your basket synced across devices.
            </p>
          </div>
          <div className="pt-4 border-t border-border flex items-center gap-2 text-xs text-stone">
            <ShieldCheck className="w-4 h-4 text-burgundy shrink-0" />
            <span>Encrypted session security · Direct UK trade &amp; customer portal</span>
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 space-y-6">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-charcoal">Sign In</h2>
            <p className="text-xs text-stone mt-1">
              Enter your registered email address and password.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium mb-1.5">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-medium">
                  Password
                </label>
                <Link
                  href="/account/forgot-password"
                  className="text-xs text-burgundy hover:underline font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-burgundy font-medium">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy text-paper py-3 text-sm font-semibold hover:bg-burgundy-dark disabled:opacity-50 transition-colors"
            >
              {loading ? "Signing In…" : "Sign In"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-xs text-stone pt-4 border-t border-border">
            New to British Furniture?{" "}
            <Link href="/account/register" className="text-burgundy font-semibold hover:underline">
              Create a customer or trade account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
