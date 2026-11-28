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
const SLIDE_INTERVAL_MS = 4600;

const ENTER_ANIMATION_CLASSES = [
  "bf-hero-enter-zoom",
  "bf-hero-enter-pan",
  "bf-hero-enter-iris",
  "bf-hero-enter-sweep",
] as const;

const KEN_BURNS_CLASSES = [
  "bf-hero-kb-0",
  "bf-hero-kb-1",
  "bf-hero-kb-2",
] as const;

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
  const [slideState, setSlideState] = useState<{
    activeIdx: number;
    prevIdx: number | null;
    cycle: number;
  }>({ activeIdx: 0, prevIdx: null, cycle: 0 });
  const [controlsPaused, setControlsPaused] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const touchStartX = useRef<number | null>(null);

  const count = validSlides.length;

  const goToIndex = useCallback(
    (nextIndex: number) => {
      if (count <= 1) return;
      setSlideState((prev) => {
        const normalized = ((nextIndex % count) + count) % count;
        if (normalized === prev.activeIdx) return prev;
        return {
          activeIdx: normalized,
          prevIdx: prev.activeIdx,
          cycle: prev.cycle + 1,
        };
      });
    },
    [count]
  );

  const goNext = useCallback(() => {
    if (count <= 1) return;
    setSlideState((prev) => ({
      activeIdx: (prev.activeIdx + 1) % count,
      prevIdx: prev.activeIdx,
      cycle: prev.cycle + 1,
    }));
  }, [count]);

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    setSlideState((prev) => ({
      activeIdx: (prev.activeIdx - 1 + count) % count,
      prevIdx: prev.activeIdx,
      cycle: prev.cycle + 1,
    }));
  }, [count]);

  useEffect(() => {
    if (count <= 1 || controlsPaused || reducedMotion) return;
    const timer = setInterval(goNext, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [count, controlsPaused, reducedMotion, goNext, slideState.cycle]);

  if (count === 0) return null;

  const safeIdx = slideState.activeIdx % count;
  const safePrevIdx =
    slideState.prevIdx !== null ? slideState.prevIdx % count : null;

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
      onFocus={() => setControlsPaused(true)}
      onBlur={() => setControlsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full bg-white border-b border-border overflow-hidden select-none"
    >
      <div className="relative w-full h-[250px] sm:h-[360px] md:h-[430px] lg:h-[490px] xl:h-[530px] overflow-hidden">
        {validSlides.map((slide, idx) => {
          const isActive = idx === safeIdx;
          const isExiting = !isActive && idx === safePrevIdx;
          const enterClass = reducedMotion
            ? ""
            : ENTER_ANIMATION_CLASSES[
                slideState.cycle % ENTER_ANIMATION_CLASSES.length
              ];
          const kenBurnsClass = reducedMotion
            ? ""
            : KEN_BURNS_CLASSES[idx % KEN_BURNS_CLASSES.length];

          const layerStateClass = isActive
            ? `z-20 opacity-100 pointer-events-auto ${
                slideState.cycle > 0 && !reducedMotion ? enterClass : ""
              }`
            : isExiting
              ? `z-10 pointer-events-none ${
                  reducedMotion ? "opacity-0" : "bf-hero-exit-soft"
                }`
              : "z-0 opacity-0 pointer-events-none";

          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 w-full h-full will-change-[opacity,transform,filter] ${layerStateClass}`}
            >
              <img
                src={slide.imageUrl!}
                alt={slide.title}
                decoding="async"
                loading="eager"
                className={`w-full h-full object-cover object-right md:object-center block will-change-transform ${
                  isActive ? kenBurnsClass : ""
                }`}
              />

              {/* Subtle left readable atmospheric veil */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-linear-to-r from-white/95 via-white/80 sm:via-white/60 md:via-white/40 to-transparent"
              />

              {/* Crisp HTML Typography & CTA */}
              <div className="absolute inset-0 max-w-7xl mx-auto px-5 sm:px-8 flex items-center">
                <div
                  key={isActive ? `copy-${slide.id}-${slideState.cycle}` : slide.id}
                  className={`max-w-lg space-y-2.5 sm:space-y-4 ${
                    isActive && slideState.cycle > 0 && !reducedMotion
                      ? "bf-hero-copy-in"
                      : ""
                  }`}
                >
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

        {/* Pagination Dots with Live Auto-Advance Progress Indicator */}
        {count > 1 && (
          <div
            onMouseEnter={() => setControlsPaused(true)}
            onMouseLeave={() => setControlsPaused(false)}
            className="absolute bottom-3.5 sm:bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-charcoal/55 backdrop-blur-xs rounded-full px-3.5 py-1.5 z-30 shadow-sm"
            role="tablist"
            aria-label="Slide pagination"
          >
            {validSlides.map((slide, idx) => {
              const isCurrent = idx === safeIdx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                  onClick={() => goToIndex(idx)}
                  className={`relative h-2 rounded-full overflow-hidden transition-all duration-300 ${
                    isCurrent
                      ? "w-8 bg-white/35 ring-1 ring-white/90"
                      : "w-2 bg-white/75 hover:bg-white"
                  }`}
                >
                  {isCurrent && (
                    <span
                      key={`progress-${safeIdx}-${slideState.cycle}`}
                      className={`absolute inset-0 rounded-full bg-burgundy ${
                        !controlsPaused && !reducedMotion
                          ? "bf-hero-progress-bar"
                          : ""
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
