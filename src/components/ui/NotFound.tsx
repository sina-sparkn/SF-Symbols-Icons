import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import type { ResolvedTheme } from "@/types/symbol";

gsap.registerPlugin(useGSAP);

export function NotFound({
  pathname,
  theme,
  onCycleTheme,
  onGoHome,
  onOpenLibrary,
}: {
  pathname: string;
  theme: ResolvedTheme;
  onCycleTheme: () => void;
  onGoHome: () => void;
  onOpenLibrary: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.from(".nf-plate", {
          autoAlpha: 0,
          scale: 0.94,
          y: 18,
          duration: 0.65,
          clearProps: "transform",
        }).from(
          ".nf-item",
          {
            autoAlpha: 0,
            y: 12,
            duration: 0.5,
            stagger: 0.06,
            clearProps: "transform",
          },
          "-=0.35"
        );
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <div
      ref={rootRef}
      className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]"
    >
      <Header
        theme={theme}
        onCycleTheme={onCycleTheme}
        onGoHome={onGoHome}
        onOpenLibrary={onOpenLibrary}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 py-12 flex flex-col items-center justify-center text-center">
        <div className="nf-plate drafting-canvas relative w-full max-w-[440px] rounded-3xl border border-[var(--line)] shadow-[var(--plate-shadow)] px-8 py-14 sm:py-16 flex flex-col items-center">
          <span className="pointer-events-none absolute top-4 left-4 w-3.5 h-3.5 border-t border-l border-[var(--line-strong)]" />
          <span className="pointer-events-none absolute top-4 right-4 w-3.5 h-3.5 border-t border-r border-[var(--line-strong)]" />
          <span className="pointer-events-none absolute bottom-4 left-4 w-3.5 h-3.5 border-b border-l border-[var(--line-strong)]" />
          <span className="pointer-events-none absolute bottom-4 right-4 w-3.5 h-3.5 border-b border-r border-[var(--line-strong)]" />

          <div className="text-[clamp(4.5rem,14vw,7rem)] font-bold tracking-[-0.055em] leading-none text-[var(--ink)] select-none tabular-nums">
            404
          </div>
          <span className="mt-4 inline-flex items-center px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-mono-code text-xs max-w-full truncate">
            {pathname}
          </span>
        </div>

        <h1 className="nf-item mt-8 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[var(--ink)]">
          Page not found
        </h1>
        <p className="nf-item mt-2 text-sm sm:text-base text-[var(--muted-subtle)] max-w-[38ch]">
          This route does not exist. Head back to browse all 7,500+ symbols.
        </p>

        <div className="nf-item mt-7 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onGoHome();
            }}
            className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-semibold hover:bg-[var(--accent-hover)] transition-colors"
          >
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
              className="transition-transform duration-200 group-hover:-translate-x-0.5"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Back to symbols
          </a>
        </div>
      </main>

      <Footer />
    </div>
  );
}
