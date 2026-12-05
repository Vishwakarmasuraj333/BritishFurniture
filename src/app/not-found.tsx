import Link from "next/link";
import { ArrowRight, Compass, Home, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 sm:px-6 py-16 bg-ivory">
      <div className="max-w-xl w-full rounded-3xl bg-paper border border-border p-8 sm:p-12 text-center shadow-sm space-y-5 bf-animate-pop-in">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-soft text-burgundy px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em]">
          404 · Page Not Found
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-charcoal leading-tight">
          We couldn&apos;t find that page.
        </h1>
        <p className="text-sm text-stone leading-relaxed">
          The page you requested may have moved or is no longer available. Explore our commercial seating, sit-stand desks, or reach our Southampton trade desk below.
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-burgundy text-paper px-5 py-3 text-sm font-semibold hover:bg-burgundy-dark transition-colors"
          >
            <Home className="w-4 h-4" />
            Return Home
          </Link>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-ivory text-charcoal px-5 py-3 text-sm font-semibold hover:bg-linen transition-colors"
          >
            <Search className="w-4 h-4 text-burgundy" />
            Browse Catalogue
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-paper text-charcoal px-4 py-3 text-sm font-medium hover:bg-linen transition-colors"
          >
            <Compass className="w-4 h-4 text-burgundy" />
            Contact Us
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
