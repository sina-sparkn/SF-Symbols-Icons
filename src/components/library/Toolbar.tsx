import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import type { Filters, GridDensity, SearchScope } from "@/types/symbol";

type ToolbarProps = {
  searchInputRef: React.RefObject<HTMLInputElement>;
  searchQuery: string;
  searchScope: SearchScope;
  category: string;
  selectedOption: Filters;
  previewSize: number;
  gridDensity: GridDensity;
  bulkMode: boolean;
  loading: boolean;
  resultCount: number;
  recentSearches: string[];
  onSearchChange: (value: string) => void;
  onSearchCommit: (value: string) => void;
  onClearSearch: () => void;
  onToggleScope: () => void;
  onFilterChange: (option: Filters) => void;
  onPreviewSizeChange: (size: number) => void;
  onToggleDensity: () => void;
  onToggleBulkMode: () => void;
  onRemoveRecentSearch: (q: string) => void;
  onClearRecentSearches: () => void;
};

export function Toolbar({
  searchInputRef,
  searchQuery,
  searchScope,
  category,
  selectedOption,
  previewSize,
  gridDensity,
  bulkMode,
  loading,
  resultCount,
  recentSearches,
  onSearchChange,
  onSearchCommit,
  onClearSearch,
  onToggleScope,
  onFilterChange,
  onPreviewSizeChange,
  onToggleDensity,
  onToggleBulkMode,
  onRemoveRecentSearch,
  onClearRecentSearches,
}: ToolbarProps) {
  const [searchFocused, setSearchFocused] = useState(false);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const segmentRefs = useRef<Record<Filters, HTMLButtonElement | null>>({
    All: null,
    Outline: null,
    Filled: null,
  });

  // Sliding active pill animation on All / Outline / Filled segmented control
  useEffect(() => {
    const positionPill = (instant: boolean) => {
      const activeBtn = segmentRefs.current[selectedOption];
      const pill = pillRef.current;
      if (!activeBtn || !pill) return;
      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      gsap.to(pill, {
        x: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        duration: instant || prefersReduced ? 0 : 0.32,
        ease: "power3.out",
        overwrite: "auto",
      });
    };
    positionPill(false);
    const onResize = () => positionPill(true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [selectedOption]);

  const showHistory = searchFocused && !searchQuery.trim() && recentSearches.length > 0;

  return (
    <div className="workbench-toolbar sticky top-0 z-30 border-y border-[var(--line)] bg-[var(--toolbar-bg)] backdrop-blur-xl">
      <div className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 py-3 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <div className="flex items-center bg-[var(--surface)] border border-[var(--line)] rounded-xl focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent-ring)] transition-all">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ml-3.5 text-[var(--muted)] shrink-0"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.2" y2="16.2" />
            </svg>
            <input
              ref={searchInputRef}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => {
                window.setTimeout(() => setSearchFocused(false), 160);
              }}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && searchQuery) {
                  e.preventDefault();
                  onClearSearch();
                } else if (e.key === "Enter" && searchQuery.trim()) {
                  onSearchCommit(searchQuery.trim());
                  setSearchFocused(false);
                }
              }}
              value={searchQuery}
              type="search"
              name="search"
              autoComplete="off"
              placeholder={
                searchScope === "all"
                  ? "Search all 7,500+ symbols (try email, trash, arrow right)"
                  : `Search ${category}`
              }
              aria-label="Search symbols"
              className="w-full bg-transparent px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
            />
            {searchQuery ? (
              <div className="flex items-center gap-1 mr-2 shrink-0">
                <button
                  type="button"
                  onClick={onToggleScope}
                  aria-label={`Search scope: ${searchScope === "all" ? "all symbols" : category}. Click to switch.`}
                  title="Toggle search scope"
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium border border-[var(--line)] bg-[var(--paper)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--line-strong)] transition-colors capitalize"
                >
                  {searchScope === "all" ? "All" : category}
                </button>
                <button
                  type="button"
                  onClick={onClearSearch}
                  aria-label="Clear search"
                  className="px-2 py-0.5 rounded-md text-xs text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--paper)] transition-colors"
                >
                  Clear
                </button>
              </div>
            ) : (
              <kbd className="hidden sm:inline-flex mr-3 px-1.5 py-0.5 rounded border border-[var(--line)] bg-[var(--paper)] text-[11px] font-mono-code text-[var(--muted)]">
                /
              </kbd>
            )}
          </div>

          {/* Recent searches dropdown */}
          {showHistory && (
            <div
              role="region"
              aria-label="Recent searches"
              className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-[0_16px_40px_-18px_rgba(0,0,0,0.3)] p-2"
            >
              <div className="flex items-center justify-between px-2 pb-1.5 text-[11px] font-medium text-[var(--muted)]">
                <span>Recent searches</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onClearRecentSearches}
                  className="hover:text-[var(--ink)] transition-colors"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 px-1 pb-1">
                {recentSearches.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--paper)] text-xs text-[var(--ink)]"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onSearchChange(item);
                        onSearchCommit(item);
                        setSearchFocused(false);
                      }}
                      className="pl-2.5 pr-1 py-1 hover:text-[var(--accent)] transition-colors"
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove recent search ${item}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onRemoveRecentSearch(item)}
                      className="pr-2 pl-0.5 py-1 text-[var(--muted)] hover:text-[var(--ink)]"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
          {/* Segmented filter with GSAP sliding pill */}
          <div
            role="group"
            aria-label="Symbol style filter"
            className="relative inline-flex items-center p-1 rounded-xl bg-[var(--surface)] border border-[var(--line)] shrink-0"
          >
            <div
              ref={pillRef}
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-0 rounded-lg bg-[var(--ink)] pointer-events-none"
            />
            {(["All", "Outline", "Filled"] as Filters[]).map((option) => {
              const active = selectedOption === option;
              return (
                <button
                  key={option}
                  ref={(el) => {
                    segmentRefs.current[option] = el;
                  }}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onFilterChange(option)}
                  className={`relative z-10 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? "text-[var(--ink-inverse)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {/* Live optical preview size */}
            <label className="hidden sm:flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--muted)]">
              <span>Size</span>
              <input
                type="range"
                min={24}
                max={72}
                step={2}
                value={previewSize}
                aria-label="Grid symbol preview size"
                onChange={(e) => onPreviewSizeChange(Number(e.target.value))}
                className="optical-slider w-20"
              />
              <span className="font-mono-code text-[var(--ink)] w-6 text-right tabular-nums">
                {previewSize}
              </span>
            </label>

            {/* Grid density toggle */}
            <button
              type="button"
              onClick={onToggleDensity}
              aria-pressed={gridDensity === "compact"}
              aria-label={
                gridDensity === "compact"
                  ? "Switch to comfortable grid"
                  : "Switch to compact grid"
              }
              title={
                gridDensity === "compact"
                  ? "Comfortable grid"
                  : "Compact grid"
              }
              className={`h-9 w-9 rounded-xl border flex items-center justify-center transition-colors ${
                gridDensity === "compact"
                  ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                  : "bg-[var(--surface)] border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]"
              }`}
            >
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
                {gridDensity === "compact" ? (
                  <>
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="7" height="7" rx="1" />
                  </>
                ) : (
                  <>
                    <rect x="3" y="3" width="4.5" height="4.5" rx="0.8" />
                    <rect x="9.75" y="3" width="4.5" height="4.5" rx="0.8" />
                    <rect x="16.5" y="3" width="4.5" height="4.5" rx="0.8" />
                    <rect x="3" y="9.75" width="4.5" height="4.5" rx="0.8" />
                    <rect x="9.75" y="9.75" width="4.5" height="4.5" rx="0.8" />
                    <rect x="16.5" y="9.75" width="4.5" height="4.5" rx="0.8" />
                    <rect x="3" y="16.5" width="4.5" height="4.5" rx="0.8" />
                    <rect x="9.75" y="16.5" width="4.5" height="4.5" rx="0.8" />
                    <rect x="16.5" y="16.5" width="4.5" height="4.5" rx="0.8" />
                  </>
                )}
              </svg>
            </button>

            {/* Bulk select toggle */}
            <button
              type="button"
              onClick={onToggleBulkMode}
              aria-pressed={bulkMode}
              className={`h-9 px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                bulkMode
                  ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                  : "bg-[var(--surface)] border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]"
              }`}
            >
              {bulkMode ? "Done" : "Select"}
            </button>

            {/* Count */}
            <div className="text-xs font-medium text-[var(--muted)] whitespace-nowrap text-right tabular-nums pl-1">
              {loading ? "Loading" : `${resultCount.toLocaleString()} symbols`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
