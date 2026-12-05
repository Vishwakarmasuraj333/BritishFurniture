"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Shield,
  ArrowRight,
  Lock,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
  Building2,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandElements";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const BACKDROP_SCENES = [
  {
    src: "/images/banners/hero-slide-1-hd.jpg",
    tag: "Executive Suites · Commercial Seating",
    caption: "Architectural workspaces engineered across the UK",
  },
  {
    src: "/images/banners/hero-slide-2-hd.jpg",
    tag: "Soft Seating · Breakout Suites",
    caption: "Contract reception lounges and acoustic booth collections",
  },
  {
    src: "/images/banners/hero-slide-3-hd.jpg",
    tag: "Ergonomic Range · Task & Studio Chairs",
    caption: "Posture-certified seating & curated workstation fit-outs",
  },
  {
    src: "/images/catalog/table-boardroom.jpg",
    tag: "Boardroom Tables · Specification Grade",
    caption: "Tailored conference suites & British trade logistics",
  },
] as const;

const FADE_CLASSES = [
  "bf-hero-enter-zoom",
  "bf-hero-enter-pan",
  "bf-hero-enter-iris",
  "bf-hero-enter-sweep",
] as const;

const KB_CLASSES = ["bf-hero-kb-0", "bf-hero-kb-1", "bf-hero-kb-2"] as const;

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [sceneState, setSceneState] = useState<{
    activeIdx: number;
    prevIdx: number | null;
    cycle: number;
  }>({ activeIdx: 0, prevIdx: null, cycle: 0 });

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );

  useEffect(() => {
    if (reducedMotion) return;
    const timer = setInterval(() => {
      setSceneState((prev) => ({
        activeIdx: (prev.activeIdx + 1) % BACKDROP_SCENES.length,
        prevIdx: prev.activeIdx,
        cycle: prev.cycle + 1,
      }));
    }, 4800);
    return () => clearInterval(timer);
  }, [reducedMotion]);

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

  const activeScene = BACKDROP_SCENES[sceneState.activeIdx];

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#181715] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      {/* Full-Bleed Animated Furniture Showroom Background (Fade-in/Fade-out + Ken Burns) */}
      <div aria-hidden="true" className="fixed inset-0 z-0 overflow-hidden">
        {BACKDROP_SCENES.map((scene, idx) => {
          const isActive = idx === sceneState.activeIdx;
          const isExiting = !isActive && idx === sceneState.prevIdx;
          const enterClass = reducedMotion
            ? ""
            : FADE_CLASSES[sceneState.cycle % FADE_CLASSES.length];
          const kbClass = reducedMotion
            ? ""
            : KB_CLASSES[idx % KB_CLASSES.length];

          const layerClass = isActive
            ? `z-20 opacity-100 ${
                sceneState.cycle > 0 && !reducedMotion ? enterClass : ""
              }`
            : isExiting
              ? `z-10 ${reducedMotion ? "opacity-0" : "bf-hero-exit-soft"}`
              : "z-0 opacity-0";

          return (
            <div
              key={scene.src}
              className={`absolute inset-0 w-full h-full will-change-[opacity,transform,filter] ${layerClass}`}
            >
              <img
                src={scene.src}
                alt=""
                decoding="async"
                loading="eager"
                className={`w-full h-full object-cover object-center block will-change-transform ${
                  isActive ? kbClass : ""
                }`}
              />
            </div>
          );
        })}

        {/* Architectural Dark Slate / Espresso Atmospheric Veil */}
        <div className="absolute inset-0 z-30 bg-linear-to-br from-[#161513]/85 via-[#1C1B19]/75 to-[#281617]/82 backdrop-blur-[2px]" />
        <div className="absolute inset-0 z-30 bg-[radial-gradient(circle_at_25%_25%,rgba(196,22,28,0.14),transparent_55%),radial-gradient(circle_at_80%_75%,rgba(194,152,91,0.14),transparent_50%)]" />
      </div>

      {/* Main Executive Split Card */}
      <div className="relative z-10 w-full max-w-4xl rounded-3xl overflow-hidden border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.65)] grid grid-cols-1 lg:grid-cols-12 bf-animate-pop-in">
        {/* Left Showroom & Governance Showcase Panel */}
        <div className="lg:col-span-5 bg-[#191816]/88 backdrop-blur-md text-ivory p-7 sm:p-9 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-oak/40 bg-oak/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-oak">
              <Building2 className="w-3.5 h-3.5" /> Southampton HQ · UK
            </div>

            <div className="space-y-2.5">
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold leading-[1.12] tracking-tight text-white">
                British Furniture Operations Portal
              </h1>
              <p className="text-xs sm:text-sm text-ivory/75 leading-relaxed">
                Centralised command centre for commercial catalogue, SKU stock movements, order dispatch, and customer support.
              </p>
            </div>

            <ul className="space-y-3 pt-2 text-xs text-ivory/85">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-oak shrink-0 mt-0.5" />
                <span>7-role RBAC enforcement across admin routes</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-oak shrink-0 mt-0.5" />
                <span>Immutable staff audit logs on catalogue &amp; refunds</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-oak shrink-0 mt-0.5" />
                <span>HTTP-only encrypted session protection</span>
              </li>
            </ul>
          </div>

          {/* Live Animated Showroom Scene Pill */}
          <div className="mt-8 pt-5 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-[0.18em] text-oak font-semibold">
                {activeScene.tag}
              </span>
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {BACKDROP_SCENES.map((s, i) => (
                  <span
                    key={s.src}
                    className={`h-1.5 rounded-full transition-all duration-500 ${
                      i === sceneState.activeIdx
                        ? "w-5 bg-burgundy"
                        : "w-1.5 bg-white/30"
                    }`}
                  />
                ))}
              </div>
            </div>
            <p className="text-[11px] text-ivory/70 leading-snug">
              {activeScene.caption}
            </p>
            {!reducedMotion && (
              <div className="h-0.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  key={sceneState.cycle}
                  className="h-full w-full bg-linear-to-r from-burgundy via-oak to-burgundy bf-hero-progress-bar"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Crisp White Form Panel */}
        <div className="lg:col-span-7 bg-white/95 backdrop-blur-md p-7 sm:p-10 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <BrandLogo className="h-11 w-auto" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-soft border border-burgundy/20 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-burgundy font-semibold">
                <Shield className="w-3 h-3" /> Operations Console
              </span>
            </div>

            <div className="rounded-2xl bg-linen/90 border border-border px-4 py-3.5 text-xs text-slate-ink/85 leading-relaxed flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-burgundy shrink-0 mt-0.5" />
              <p>
                Authorised staff only. Role-based permissions and immutable audit logging are enforced on all administrative actions.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="adm-email"
                  className="block text-xs font-semibold text-charcoal mb-1.5"
                >
                  Staff Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone/65 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="adm-email"
                    type="email"
                    required
                    autoComplete="username"
                    placeholder="name@britishfurnitures.co.uk"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-border bg-ivory pl-10 pr-4 py-3 text-sm text-charcoal placeholder:text-stone/50 focus:bg-white focus:border-burgundy focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="adm-password"
                  className="block text-xs font-semibold text-charcoal mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone/65 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="adm-password"
                    type={showSecret ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="Enter staff password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-border bg-ivory pl-10 pr-11 py-3 text-sm text-charcoal placeholder:text-stone/50 focus:bg-white focus:border-burgundy focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    aria-label={showSecret ? "Hide characters" : "Reveal characters"}
                    onClick={() => setShowSecret((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone hover:text-charcoal transition-colors"
                  >
                    {showSecret ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-burgundy-soft border border-burgundy/25 px-3.5 py-2.5 text-xs text-burgundy font-medium"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="bf-shine-surface w-full inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy text-white py-3.5 px-5 text-sm font-semibold hover:bg-burgundy-dark hover:-translate-y-0.5 hover:shadow-md disabled:opacity-50 transition-all duration-200 shadow-sm cursor-pointer"
              >
                {loading ? "Authenticating…" : "Sign In to Admin"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
            <Link
              href="/"
              className="text-stone hover:text-burgundy font-medium transition-colors"
            >
              ← Return to Storefront
            </Link>
            <span className="text-[11px] text-stone/75">
              Argon2id &amp; RBAC Protected
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
