"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser, refreshCart, notify } = useStore();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          companyName,
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const detail = json.error?.details?.[0]?.message;
        setError(detail ?? json.error?.message ?? "Registration failed.");
        return;
      }
      await refreshUser();
      await refreshCart();
      notify("Account created! Please check your email to verify your address.", "success");
      router.push("/account");
    } catch {
      setError("Network error while creating account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16 bf-animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-paper border border-border rounded-3xl overflow-hidden shadow-sm">
        <div className="lg:col-span-5 bg-linen p-8 sm:p-10 flex flex-col justify-between space-y-6 border-b lg:border-b-0 lg:border-r border-border">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-burgundy text-paper flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold">
              Retail &amp; Commercial Trade
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal leading-tight">
              Create Your Account
            </h1>
            <p className="text-sm text-stone leading-relaxed">
              Save UK delivery addresses, track commercial furniture orders, and manage workspace procurement in one place.
            </p>
          </div>
          <p className="text-xs text-stone">
            Need bulk pricing for a multi-room fit-out?{" "}
            <Link href="/contact?type=BESPOKE" className="text-burgundy font-semibold hover:underline">
              Contact our Southampton team
            </Link>
          </p>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-first" className="block text-xs font-medium mb-1.5">
                  First Name *
                </label>
                <input
                  id="reg-first"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-last" className="block text-xs font-medium mb-1.5">
                  Last Name *
                </label>
                <input
                  id="reg-last"
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium mb-1.5">
                Email Address *
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-company" className="block text-xs font-medium mb-1.5">
                Company / Studio (Optional)
              </label>
              <input
                id="reg-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-medium mb-1.5">
                Password * (min 8 chars, 1 uppercase, 1 number)
              </label>
              <input
                id="reg-password"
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
              {loading ? "Creating Account…" : "Create Account"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-xs text-stone pt-3 border-t border-border">
            Already registered?{" "}
            <Link href="/account/login" className="text-burgundy font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
