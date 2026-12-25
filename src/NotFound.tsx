import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export function NotFound({ onGoHome }: { onGoHome: () => void }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pathText =
    typeof window !== "undefined" ? window.location.pathname : "/";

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
      <header className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pt-7 pb-4 flex items-center justify-between gap-4">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onGoHome();
          }}
          className="flex items-center gap-2.5 group shrink-0"
          aria-label="SF Symbols 2.0 home"
        >
          <img
            src="/images/SF-Symbols.png"
            alt=""
            className="w-8 h-8 rounded-lg transition-transform duration-300 group-hover:scale-105"
          />
          <span className="text-lg font-bold tracking-[-0.025em] whitespace-nowrap">
            SF Symbols 2.0
          </span>
        </a>

        <a
          href="https://github.com/sina-sparkn/SF-Symbols-Icons"
          target="_blank"
          rel="noopener noreferrer"
          className="group whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[var(--ink)] text-white hover:bg-[var(--accent)] transition-colors"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:fill-[var(--mint)] group-hover:stroke-[var(--mint)]"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          <span>
            <span className="hidden sm:inline">Star on </span>GitHub
          </span>
        </a>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 py-12 flex flex-col items-center justify-center text-center">
        <div className="nf-plate drafting-canvas relative w-full max-w-[440px] rounded-3xl border border-[var(--line)] shadow-[0_24px_60px_-32px_rgba(11,26,23,0.18)] px-8 py-14 sm:py-16 flex flex-col items-center">
          <span className="pointer-events-none absolute top-4 left-4 w-3.5 h-3.5 border-t border-l border-[var(--line-strong)]" />
          <span className="pointer-events-none absolute top-4 right-4 w-3.5 h-3.5 border-t border-r border-[var(--line-strong)]" />
          <span className="pointer-events-none absolute bottom-4 left-4 w-3.5 h-3.5 border-b border-l border-[var(--line-strong)]" />
          <span className="pointer-events-none absolute bottom-4 right-4 w-3.5 h-3.5 border-b border-r border-[var(--line-strong)]" />

          <div className="text-[clamp(4.5rem,14vw,7rem)] font-bold tracking-[-0.055em] leading-none text-[var(--ink)] select-none tabular-nums">
            404
          </div>
          <span className="mt-4 inline-flex items-center px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-mono-code text-xs max-w-full truncate">
            {pathText}
          </span>
        </div>

        <h1 className="nf-item mt-8 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[var(--ink)]">
          Page not found
        </h1>
        <p className="nf-item mt-2 text-sm sm:text-base text-[rgba(11,26,23,0.62)] max-w-[38ch]">
          This route doesn&apos;t exist. Head back to browse all 7,500+ icons.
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

      <footer className="border-t border-[var(--line)] bg-[var(--surface)]">
        <div className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[var(--muted)]">
          <a
            href="https://github.com/sina-sparkn"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2.5 hover:text-[var(--ink)] transition-colors"
          >
            <img
              src="/images/rounded-logo.svg"
              alt=""
              className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90"
            />
            <span>Built by Sina Zare</span>
          </a>
          <span className="text-xs">SF Symbols 2.0</span>
        </div>
      </footer>
    </div>
  );
}
