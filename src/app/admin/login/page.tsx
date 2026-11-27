"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Shield, ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandElements";

export default function AdminLoginPage() {
  const router = useRouter();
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
        setError(json.error?.message ?? "Authentication failed.");
        return;
      }
      if (json.data.user.roleCode === "CUSTOMER") {
        setError("This account does not have staff administrative permissions.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#171614] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-paper border border-border rounded-3xl p-8 sm:p-10 shadow-2xl space-y-6 bf-animate-pop-in">
        <div className="flex flex-col items-start gap-2">
          <BrandLogo className="h-11 w-auto" />
          <span className="text-[10px] uppercase tracking-[0.2em] text-burgundy font-semibold inline-flex items-center gap-1">
            <Shield className="w-3 h-3" /> Operations Console
          </span>
        </div>

        <p className="text-xs text-stone leading-relaxed bg-linen border border-border rounded-xl p-3.5">
          Authorised staff only. Role-based permissions and immutable audit logging are enforced on all administrative actions.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="adm-email" className="block text-xs font-medium mb-1.5">
              Staff Email
            </label>
            <input
              id="adm-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="adm-password" className="block text-xs font-medium mb-1.5">
              Password
            </label>
            <input
              id="adm-password"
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
            {loading ? "Authenticating…" : "Sign In to Admin"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-4 border-t border-border text-center">
          <Link href="/" className="text-xs text-stone hover:text-burgundy font-medium">
            ← Return to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
