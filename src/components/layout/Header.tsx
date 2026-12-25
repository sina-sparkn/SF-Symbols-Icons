import type { ResolvedTheme } from "@/types/symbol";

export function Header({
  theme,
  isLibraryActive = false,
  onCycleTheme,
  onGoHome,
  onOpenLibrary,
}: {
  theme: ResolvedTheme;
  isLibraryActive?: boolean;
  onCycleTheme: () => void;
  onGoHome: () => void;
  onOpenLibrary: () => void;
}) {
  return (
    <header className="w-full max-w-[1440px] mx-auto px-3.5 min-[375px]:px-5 md:px-10 lg:px-14 pt-6 pb-4 flex items-center justify-between gap-2 min-[375px]:gap-3">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          onGoHome();
        }}
        className="flex items-center gap-2 min-[375px]:gap-2.5 group shrink-0"
        aria-label="SF Symbols home"
      >
        <img
          src="/images/SF-Symbols.png"
          alt=""
          className="w-7 h-7 min-[375px]:w-8 min-[375px]:h-8 rounded-lg transition-transform duration-300 group-hover:scale-105"
        />
        <span className="text-[15px] min-[375px]:text-base sm:text-lg font-bold tracking-[-0.025em] whitespace-nowrap">
          SF Symbols
        </span>
      </a>

      <nav className="flex items-center gap-1.5 min-[375px]:gap-2 shrink-0" aria-label="Primary">
        <a
          href="/library"
          onClick={(e) => {
            e.preventDefault();
            onOpenLibrary();
          }}
          aria-current={isLibraryActive ? "page" : undefined}
          className={`inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
            isLibraryActive
              ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
              : "bg-[var(--surface)] border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]"
          }`}
        >
          Library
        </a>

        <button
          type="button"
          onClick={onCycleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--line-strong)] flex items-center justify-center transition-colors"
        >
          {theme === "dark" ? (
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
              <line x1="12" y1="2" x2="12" y2="4" />
              <line x1="12" y1="20" x2="12" y2="22" />
              <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
              <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
              <line x1="2" y1="12" x2="4" y2="12" />
              <line x1="20" y1="12" x2="22" y2="12" />
              <line x1="4.93" y1="19.07" x2="6.34" y2="17.66" />
              <line x1="17.66" y1="6.34" x2="19.07" y2="4.93" />
            </svg>
          ) : (
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        <a
          href="https://github.com/sina-sparkn/SF-Symbols-Icons"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Star on GitHub"
          className="group whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium w-8 h-8 min-[360px]:w-auto min-[360px]:h-auto min-[360px]:px-3 min-[360px]:py-1.5 sm:px-4 sm:py-2 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] hover:bg-[var(--accent)] hover:text-white transition-colors"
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
          <span className="hidden min-[360px]:inline">
            <span className="hidden sm:inline">Star on </span>GitHub
          </span>
        </a>
      </nav>
    </header>
  );
}
