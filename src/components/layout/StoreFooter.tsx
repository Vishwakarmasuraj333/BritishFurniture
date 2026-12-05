"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, Phone, MapPin, CheckCircle2, ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandElements";
import { CookieSettingsButton } from "@/components/privacy/CookieSettingsButton";

interface StoreFooterProps {
  supportPhone: string;
  supportEmail: string;
  address: string;
}

export function StoreFooter({
  supportPhone,
  supportEmail,
  address,
}: StoreFooterProps) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function handleNewsletter(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setIsError(false);

    if (!email.trim() || !consent) {
      setIsError(true);
      setStatusMsg("Please enter a valid email and tick the consent box.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source: "footer", consent: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        setIsError(true);
        setStatusMsg(json.error?.message ?? "Subscription failed.");
      } else {
        setStatusMsg(
          json.data?.promoCode
            ? `Subscribed! Welcome code: ${json.data.promoCode}`
            : "Subscribed to British Furniture updates."
        );
        setEmail("");
      }
    } catch {
      setIsError(true);
      setStatusMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <footer className="mt-auto bg-white text-charcoal border-t-2 border-burgundy">
      {/* Clean White Newsletter Dispatch Band */}
      <section className="bg-ivory border-b border-border py-10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-burgundy bg-burgundy-soft inline-block px-3 py-1 rounded-full">
              Trade &amp; Studio Dispatch
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-charcoal">
              Stay Informed on New Releases
            </h2>
            <p className="text-sm text-stone leading-relaxed">
              Receive seasonal seating bulletins, commercial specification updates, and verified promotional offers.
            </p>
          </div>
          <form
            onSubmit={handleNewsletter}
            className="lg:col-span-7 space-y-3 bg-white text-charcoal border border-border rounded-2xl p-5 sm:p-6 shadow-2xs"
            noValidate
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label htmlFor="footer-newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="footer-newsletter-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address…"
                className="flex-1 rounded-xl border border-border bg-ivory px-4 py-3 text-sm text-charcoal focus:bg-white focus:border-burgundy focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="bf-shine-surface inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy text-white px-6 py-3 text-sm font-semibold hover:bg-burgundy-dark transition-colors disabled:opacity-60"
              >
                {loading ? "Subscribing…" : "Subscribe"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <label className="flex items-start gap-2.5 text-xs text-stone cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 rounded border-border text-burgundy accent-burgundy"
              />
              <span>
                I consent to receive marketing emails from British Furniture in accordance with the{" "}
                <Link href="/privacy-policy" className="underline hover:text-burgundy">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {statusMsg && (
              <p
                role="status"
                className={`text-xs font-medium flex items-center gap-1.5 ${
                  isError ? "text-burgundy" : "text-sage"
                }`}
              >
                {!isError && <CheckCircle2 className="w-4 h-4" />}
                {statusMsg}
              </p>
            )}
          </form>
        </div>
      </section>

      {/* Main Clean White Architectural Footer */}
      <div className="bg-white max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 text-sm">
        <div className="lg:col-span-4 space-y-4">
          <div className="space-y-2">
            <Link href="/" className="inline-block">
              <BrandLogo className="h-11 w-auto" />
            </Link>
            <p className="text-[10px] uppercase tracking-[0.22em] text-stone">
              Southampton · United Kingdom
            </p>
          </div>
          <p className="text-xs text-stone leading-relaxed max-w-sm">
            Commercial seating, architectural soft seating, height-adjustable desks, and tailored workplace fit-outs across the United Kingdom.
          </p>
          <div className="space-y-2.5 pt-2 text-xs text-charcoal">
            <a
              href={`tel:${supportPhone}`}
              className="text-base font-bold text-charcoal hover:text-burgundy transition-colors inline-flex items-center gap-2.5"
            >
              <span className="w-7 h-7 rounded-full bg-burgundy text-white flex items-center justify-center shrink-0">
                <Phone className="w-3.5 h-3.5" />
              </span>
              {supportPhone}
            </a>
            <p className="flex items-start gap-2.5 pt-1 text-stone">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-burgundy" />
              <span>{address}</span>
            </p>
            <p className="flex items-center gap-2.5 text-stone">
              <Mail className="w-4 h-4 shrink-0 text-burgundy" />
              <a
                href={`mailto:${supportEmail}`}
                className="hover:text-burgundy transition-colors underline decoration-border underline-offset-4"
              >
                {supportEmail}
              </a>
            </p>
          </div>
        </div>

        <div className="lg:col-span-2">
          <h3 className="text-xs uppercase tracking-[0.18em] font-semibold text-charcoal border-b-2 border-burgundy/80 pb-2 mb-4">
            Collections
          </h3>
          <ul className="space-y-2.5 text-xs text-stone">
            <li><Link href="/products" prefetch={false} className="hover:text-burgundy transition-colors">All Furniture</Link></li>
            <li><Link href="/categories/seating" prefetch={false} className="hover:text-burgundy transition-colors">Commercial Seating</Link></li>
            <li><Link href="/categories/soft-seating" prefetch={false} className="hover:text-burgundy transition-colors">Soft Seating</Link></li>
            <li><Link href="/categories/furniture" prefetch={false} className="hover:text-burgundy transition-colors">Desks &amp; Storage</Link></li>
            <li><Link href="/categories/bundle" prefetch={false} className="hover:text-burgundy transition-colors">Workstation Bundles</Link></li>
          </ul>
        </div>

        <div className="lg:col-span-3">
          <h3 className="text-xs uppercase tracking-[0.18em] font-semibold text-charcoal border-b-2 border-burgundy/80 pb-2 mb-4">
            Customer Care &amp; Policies
          </h3>
          <ul className="space-y-2.5 text-xs text-stone">
            <li><Link href="/orders/track" prefetch={false} className="hover:text-burgundy transition-colors">Track Your Order</Link></li>
            <li><Link href="/delivery" prefetch={false} className="hover:text-burgundy transition-colors">Delivery &amp; Warranty</Link></li>
            <li><Link href="/shipping" prefetch={false} className="hover:text-burgundy transition-colors">Shipping &amp; Delivery</Link></li>
            <li><Link href="/returns" prefetch={false} className="hover:text-burgundy transition-colors">Returns &amp; Refunds</Link></li>
            <li><Link href="/faqs" prefetch={false} className="hover:text-burgundy transition-colors">Frequently Asked Questions</Link></li>
            <li><Link href="/privacy-policy/" prefetch={false} className="hover:text-burgundy transition-colors">Privacy &amp; Cookies Policy</Link></li>
            <li><CookieSettingsButton /></li>
            <li><Link href="/terms" prefetch={false} className="hover:text-burgundy transition-colors">Terms &amp; Conditions</Link></li>
          </ul>
        </div>

        <div className="lg:col-span-3">
          <h3 className="text-xs uppercase tracking-[0.18em] font-semibold text-charcoal border-b-2 border-burgundy/80 pb-2 mb-4">
            Services &amp; Trade
          </h3>
          <ul className="space-y-2.5 text-xs text-stone">
            <li><Link href="/about" prefetch={false} className="hover:text-burgundy transition-colors">About British Furniture</Link></li>
            <li><Link href="/services" prefetch={false} className="hover:text-burgundy transition-colors">Workspace Services</Link></li>
            <li><Link href="/services/install-calculator" prefetch={false} className="hover:text-burgundy transition-colors">Installation Calculator</Link></li>
            <li><Link href="/contact?type=BESPOKE" prefetch={false} className="hover:text-burgundy transition-colors">Bespoke Fit-Out Quotes</Link></li>
            <li><Link href="/account" prefetch={false} className="hover:text-burgundy transition-colors">Customer Account</Link></li>
            <li><Link href="/wishlist" prefetch={false} className="hover:text-burgundy transition-colors">Saved Wishlist</Link></li>
            <li><Link href="/admin" prefetch={false} className="hover:text-burgundy transition-colors font-medium">Staff Operations Portal</Link></li>
          </ul>
        </div>
      </div>

      {/* Bottom Clean White Legal Bar */}
      <div className="bg-ivory border-t border-border py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-stone">
          <p>© {new Date().getFullYear()} British Furniture. All Rights Reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/privacy-policy/" className="hover:text-burgundy underline underline-offset-4">
              Privacy Policy
            </Link>
            <CookieSettingsButton className="hover:text-burgundy underline underline-offset-4 cursor-pointer" />
            <span>GBP (£) · UK VAT Invoices Issued on Confirmed Orders</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
