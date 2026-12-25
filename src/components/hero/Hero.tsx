import { useState, useEffect, useRef, useCallback } from "react";
import gsap from "gsap";
import { Categories, INITIAL_HERO_ICON } from "@/constants/symbols";
import { loadIcons } from "@/services/symbolRepository";
import { GlyphSvg } from "@/components/symbol-card/GlyphSvg";
import type { SymbolIcon } from "@/types/symbol";

type HeroProps = {
  allSymbolNames: string[];
  tintColor: string;
  isInspectorOpen: boolean;
  specimenCardRef: React.RefObject<HTMLDivElement>;
  specimenGlyphRef: React.RefObject<HTMLDivElement>;
  onBrowse: () => void;
  onOpenInspector: (icon: SymbolIcon) => void;
};

export function Hero({
  allSymbolNames,
  tintColor,
  isInspectorOpen,
  specimenCardRef,
  specimenGlyphRef,
  onBrowse,
  onOpenInspector,
}: HeroProps) {
  const [heroIcon, setHeroIcon] = useState<SymbolIcon | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const swapRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const allNamesRef = useRef<string[]>([]);
  const prefetchedRef = useRef<SymbolIcon | null>(null);
  const busyRef = useRef(false);
  const swapCountRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    allNamesRef.current = allSymbolNames;
  }, [allSymbolNames]);

  useEffect(() => {
    mountedRef.current = true;
    const swapEl = swapRef.current;
    const labelEl = labelRef.current;
    return () => {
      mountedRef.current = false;
      busyRef.current = false;
      if (swapEl) gsap.killTweensOf(swapEl);
      if (labelEl) gsap.killTweensOf(labelEl);
    };
  }, []);

  const pickRandomName = useCallback((exclude?: string): string | null => {
    const pool = allNamesRef.current;
    if (pool.length === 0) return null;
    if (pool.length === 1) return pool[0];
    let candidate = pool[Math.floor(Math.random() * pool.length)];
    if (candidate === exclude) {
      candidate = pool[(pool.indexOf(candidate) + 1) % pool.length];
    }
    return candidate;
  }, []);

  const prefetchNext = useCallback(
    async (exclude?: string) => {
      const nextName = pickRandomName(exclude);
      if (!nextName) return;
      try {
        const [icon] = await loadIcons([nextName]);
        if (mountedRef.current && icon) prefetchedRef.current = icon;
      } catch {
        // Prefetch is best-effort; next cycle retries cleanly
      }
    },
    [pickRandomName]
  );

  // Initial seed icon
  useEffect(() => {
    let active = true;
    loadIcons([INITIAL_HERO_ICON])
      .then((icons) => {
        if (active && icons[0]) setHeroIcon(icons[0]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Warm prefetch buffer once symbol pool arrives
  useEffect(() => {
    if (allSymbolNames.length > 0 && !prefetchedRef.current) {
      void prefetchNext(INITIAL_HERO_ICON);
    }
  }, [allSymbolNames.length, prefetchNext]);

  const applySwap = useCallback((nextIcon: SymbolIcon) => {
    const swapEl = swapRef.current;
    const labelEl = labelRef.current;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!swapEl || reduceMotion) {
      setHeroIcon(nextIcon);
      busyRef.current = false;
      return;
    }

    const targets = labelEl ? [swapEl, labelEl] : [swapEl];
    gsap.to(targets, {
      autoAlpha: 0,
      scale: 0.9,
      y: -6,
      duration: 0.16,
      ease: "power2.in",
      force3D: true,
      overwrite: "auto",
      onComplete: () => {
        if (!mountedRef.current) {
          busyRef.current = false;
          return;
        }
        swapCountRef.current += 1;
        setHeroIcon((prev) => {
          if (prev?.iconName === nextIcon.iconName) {
            busyRef.current = false;
            gsap.to(targets, {
              autoAlpha: 1,
              scale: 1,
              y: 0,
              duration: 0.24,
              ease: "power2.out",
            });
            return prev;
          }
          return nextIcon;
        });
      },
    });
  }, []);

  const cycleRandom = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;

    const prefetched = prefetchedRef.current;
    if (prefetched) {
      prefetchedRef.current = null;
      applySwap(prefetched);
      void prefetchNext(prefetched.iconName);
      return;
    }

    const nextName = pickRandomName(heroIcon?.iconName);
    if (!nextName) {
      busyRef.current = false;
      return;
    }
    try {
      const [icon] = await loadIcons([nextName]);
      if (mountedRef.current && icon) {
        applySwap(icon);
        void prefetchNext(icon.iconName);
      } else {
        busyRef.current = false;
      }
    } catch {
      busyRef.current = false;
    }
  }, [applySwap, heroIcon?.iconName, pickRandomName, prefetchNext]);

  // Smooth phase-2 entrance after glyph changes
  useEffect(() => {
    if (swapCountRef.current === 0) return;
    const swapEl = swapRef.current;
    const labelEl = labelRef.current;
    if (!swapEl) {
      busyRef.current = false;
      return;
    }
    const targets = labelEl ? [swapEl, labelEl] : [swapEl];
    gsap.fromTo(
      targets,
      { autoAlpha: 0, scale: 0.92, y: 6 },
      {
        autoAlpha: 1,
        scale: 1,
        y: 0,
        duration: 0.34,
        ease: "power3.out",
        force3D: true,
        overwrite: "auto",
        onComplete: () => {
          busyRef.current = false;
        },
      }
    );
  }, [heroIcon]);

  // Gentle auto-cycle across all icons (paused on hover, inspector open, or reduced motion)
  useEffect(() => {
    if (!heroIcon || isInspectorOpen || isHovered) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      void cycleRandom();
    }, 3600);
    return () => window.clearInterval(timer);
  }, [heroIcon, isInspectorOpen, isHovered, cycleRandom]);

  return (
    <section className="hero-section w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pt-6 pb-10 md:pt-12 md:pb-14 lg:pt-16 lg:pb-20 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-center">
      <div className="md:col-span-7 flex flex-col items-start">
        <div className="overflow-hidden pb-3 pr-3">
          <h1 className="hero-line text-[clamp(2.5rem,6.2vw,5.6rem)] font-bold tracking-[-0.04em] leading-[1.08] text-[var(--ink)]">
            SF Symbols 2.0
          </h1>
        </div>
        <div className="overflow-hidden pb-2">
          <p className="hero-line text-sm sm:text-base font-medium tracking-[-0.01em] leading-relaxed text-[var(--muted-subtle)] mt-1 max-w-[52ch]">
            7,500+ icons across {Categories.length} categories, ready as React
            JSX or SVG.
          </p>
        </div>
        <div className="hero-fade flex flex-wrap items-center gap-3 mt-6 md:mt-7">
          <button
            type="button"
            onClick={onBrowse}
            className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-semibold hover:bg-[var(--accent-hover)] transition-colors"
          >
            Browse symbols
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="transition-transform duration-200 group-hover:translate-y-0.5"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <polyline points="18 13 12 19 6 13" />
            </svg>
          </button>
          <button
            type="button"
            disabled={!heroIcon}
            onClick={() => {
              if (heroIcon) onOpenInspector(heroIcon);
            }}
            className="px-5 py-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] text-sm font-medium hover:border-[var(--ink)] disabled:opacity-50 transition-colors"
          >
            Open inspector
          </button>
        </div>
      </div>

      {/* Interactive Optical Specimen Plate */}
      <div className="md:col-span-5 specimen-perspective specimen-parallax flex justify-center md:justify-end">
        <div
          ref={specimenCardRef}
          onPointerEnter={() => setIsHovered(true)}
          onPointerLeave={() => setIsHovered(false)}
          onClick={() => {
            void cycleRandom();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              void cycleRandom();
            }
          }}
          role="button"
          tabIndex={0}
          aria-label={
            heroIcon
              ? `Preview next specimen glyph (showing ${heroIcon.sourceName})`
              : "Optical glyph specimen preview"
          }
          className="specimen-stage drafting-canvas relative w-full max-w-[390px] rounded-2xl border border-[var(--line)] shadow-[var(--plate-shadow)] overflow-hidden cursor-pointer select-none flex flex-col"
        >
          <div className="relative flex-1 min-h-[210px] sm:min-h-[240px] flex items-center justify-center">
            <span className="pointer-events-none absolute top-3.5 left-3.5 w-3 h-3 border-t border-l border-[var(--line-strong)]" />
            <span className="pointer-events-none absolute top-3.5 right-3.5 w-3 h-3 border-t border-r border-[var(--line-strong)]" />
            <span className="pointer-events-none absolute bottom-3.5 left-3.5 w-3 h-3 border-b border-l border-[var(--line-strong)]" />
            <span className="pointer-events-none absolute bottom-3.5 right-3.5 w-3 h-3 border-b border-r border-[var(--line-strong)]" />

            <div
              ref={specimenGlyphRef}
              style={{ color: tintColor }}
              className="relative z-10 flex items-center justify-center transition-colors duration-200 will-change-transform"
            >
              <div
                ref={swapRef}
                className="flex items-center justify-center will-change-transform"
              >
                {heroIcon ? (
                  <GlyphSvg icon={heroIcon} size={108} />
                ) : (
                  <div className="w-24 h-24 rounded-2xl bg-[var(--paper)] animate-pulse" />
                )}
              </div>
            </div>
          </div>

          <div className="relative z-10 border-t border-[var(--line)] bg-[var(--surface-elevated)] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span
              ref={labelRef}
              className="font-mono-code text-[var(--ink)] truncate will-change-transform origin-left"
            >
              {heroIcon?.sourceName ?? "loading"}
            </span>
            <span className="text-[var(--muted)] shrink-0">Click to cycle</span>
          </div>
        </div>
      </div>
    </section>
  );
}
