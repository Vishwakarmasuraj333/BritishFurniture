"use client";

import React, {
  useEffect,
  useState,
  useCallback,
  useRef,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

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

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  ctaText: string | null;
  ctaHref: string | null;
  imageUrl: string | null;
}

export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const validSlides = slides.filter((s) => Boolean(s.imageUrl));
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const touchStartX = useRef<number | null>(null);

  const count = validSlides.length;

  const goNext = useCallback(() => {
    if (count <= 1) return;
    setActiveIdx((prev) => (prev + 1) % count);
  }, [count]);

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    setActiveIdx((prev) => (prev - 1 + count) % count);
  }, [count]);

  useEffect(() => {
    if (count <= 1 || paused || reducedMotion) return;
    const timer = setInterval(goNext, 5000);
    return () => clearInterval(timer);
  }, [count, paused, reducedMotion, goNext]);

  if (count === 0) return null;

  const safeIdx = activeIdx % count;

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 40) {
      if (delta < 0) goNext();
      else goPrev();
    }
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured British Furniture promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full bg-white border-b border-border overflow-hidden select-none"
    >
      <div className="relative w-full h-[250px] sm:h-[360px] md:h-[430px] lg:h-[490px] xl:h-[530px] overflow-hidden">
        {validSlides.map((slide, idx) => {
          const isActive = idx === safeIdx;
          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 w-full h-full ${
                reducedMotion
                  ? ""
                  : "transition-[opacity,transform] duration-[1150ms] ease-in-out"
              } ${
                isActive
                  ? "opacity-100 scale-100 z-10 pointer-events-auto"
                  : "opacity-0 scale-[1.03] z-0 pointer-events-none"
              }`}
            >
              <img
                src={slide.imageUrl!}
                alt={slide.title}
                decoding="async"
                loading={idx === 0 ? "eager" : "lazy"}
                className="w-full h-full object-cover object-right md:object-center block"
              />

              {/* Subtle left readable atmospheric veil */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-linear-to-r from-white/95 via-white/80 sm:via-white/60 md:via-white/40 to-transparent"
              />

              {/* Crisp HTML Typography & CTA */}
              <div className="absolute inset-0 max-w-7xl mx-auto px-5 sm:px-8 flex items-center">
                <div className="max-w-lg space-y-2.5 sm:space-y-4">
                  {slide.badgeText && (
                    <p className="inline-block rounded-full bg-burgundy-soft border border-burgundy/20 px-3 py-1 text-[10px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-burgundy">
                      {slide.badgeText}
                    </p>
                  )}

                  <h1 className="font-serif text-2xl sm:text-4xl lg:text-[44px] font-semibold text-charcoal leading-[1.12] tracking-tight">
                    {slide.title}
                  </h1>

                  {slide.subtitle && (
                    <p className="hidden sm:block text-xs sm:text-sm md:text-base text-slate-ink/85 max-w-md leading-relaxed">
                      {slide.subtitle}
                    </p>
                  )}

                  <div className="pt-1">
                    <Link
                      href={slide.ctaHref || "/products"}
                      tabIndex={isActive ? 0 : -1}
                      className="bf-shine-surface inline-flex items-center gap-2 rounded-xl bg-burgundy text-white px-5 py-2.5 sm:px-6 sm:py-3 text-xs sm:text-sm font-semibold hover:bg-burgundy-dark hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 shadow-sm"
                    >
                      <span>{slide.ctaText || "Shop Now"}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Pagination Dots */}
        {count > 1 && (
          <div
            className="absolute bottom-3.5 sm:bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-charcoal/50 backdrop-blur-xs rounded-full px-3.5 py-1.5 z-20"
            role="tablist"
            aria-label="Slide pagination"
          >
            {validSlides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={idx === safeIdx}
                aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                onClick={() => setActiveIdx(idx)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === safeIdx
                    ? "w-7 bg-burgundy ring-1 ring-white/90"
                    : "w-2 bg-white/80 hover:bg-white"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
