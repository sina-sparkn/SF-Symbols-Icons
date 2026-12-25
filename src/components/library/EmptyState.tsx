import { SUGGESTED_SEARCHES } from "@/constants/symbols";
import type { Filters, LibraryView, SearchScope } from "@/types/symbol";

type EmptyStateProps = {
  view: LibraryView;
  collectionName?: string;
  category: string;
  searchQuery: string;
  searchScope: SearchScope;
  selectedOption: Filters;
  onSelectSuggestion: (term: string) => void;
  onSearchAll: () => void;
  onClearSearch: () => void;
  onResetFilter: () => void;
  onBrowseCategories: () => void;
};

export function EmptyState({
  view,
  collectionName,
  category,
  searchQuery,
  searchScope,
  selectedOption,
  onSelectSuggestion,
  onSearchAll,
  onClearSearch,
  onResetFilter,
  onBrowseCategories,
}: EmptyStateProps) {
  const trimmed = searchQuery.trim();

  let title = `No ${selectedOption.toLowerCase()} symbols in ${category}`;
  let subtitle = "Try switching the style filter or exploring another category.";

  if (trimmed) {
    title =
      searchScope === "all"
        ? `No symbols for "${trimmed}"`
        : `No symbols for "${trimmed}" in ${category}`;
    subtitle = "Try a simpler keyword or pick one of these popular searches.";
  } else if (view === "favorites") {
    title = "No saved favorites yet";
    subtitle = "Click the heart button on any symbol card or inside the inspector.";
  } else if (view === "recent") {
    title = "No recently viewed symbols";
    subtitle = "Open any symbol in the inspector to keep it handy here.";
  } else if (view === "collection") {
    title = collectionName
      ? `"${collectionName}" is empty`
      : "This collection is empty";
    subtitle = "Add symbols from the inspector or via bulk selection.";
  }

  return (
    <div className="drafting-canvas relative rounded-3xl border border-[var(--line)] px-6 py-16 sm:py-20 text-center flex flex-col items-center overflow-hidden">
      <span className="pointer-events-none absolute top-4 left-4 w-3.5 h-3.5 border-t border-l border-[var(--line-strong)]" />
      <span className="pointer-events-none absolute top-4 right-4 w-3.5 h-3.5 border-t border-r border-[var(--line-strong)]" />
      <span className="pointer-events-none absolute bottom-4 left-4 w-3.5 h-3.5 border-b border-l border-[var(--line-strong)]" />
      <span className="pointer-events-none absolute bottom-4 right-4 w-3.5 h-3.5 border-b border-r border-[var(--line-strong)]" />

      <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mb-5 shadow-[0_8px_24px_-12px_rgba(10,127,104,0.35)]">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="20" y1="20" x2="16.2" y2="16.2" />
          <line x1="8.5" y1="8.5" x2="13.5" y2="13.5" />
          <line x1="13.5" y1="8.5" x2="8.5" y2="13.5" />
        </svg>
      </div>

      <p className="text-lg sm:text-xl font-bold tracking-[-0.025em] text-[var(--ink)] max-w-[34ch] break-words">
        {title}
      </p>
      <p className="mt-1.5 text-sm text-[var(--muted-subtle)] max-w-[42ch]">
        {subtitle}
      </p>

      {trimmed && (
        <div className="flex flex-wrap justify-center gap-1.5 mt-5 max-w-md">
          {SUGGESTED_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => onSelectSuggestion(term)}
              className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors"
            >
              {term}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap justify-center items-center gap-2.5 mt-6">
        {trimmed && searchScope === "category" && (
          <button
            type="button"
            onClick={onSearchAll}
            className="px-4 py-2 rounded-full bg-[var(--accent)] text-white text-sm font-semibold hover:bg-[var(--accent-hover)] transition-colors"
          >
            Search all symbols
          </button>
        )}
        {trimmed && (
          <button
            type="button"
            onClick={onClearSearch}
            className="px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] text-sm font-semibold hover:bg-[var(--accent)] hover:text-white transition-colors"
          >
            Clear search
          </button>
        )}
        {selectedOption !== "All" && (
          <button
            type="button"
            onClick={onResetFilter}
            className="px-4 py-2 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] text-sm font-medium hover:border-[var(--ink)] transition-colors"
          >
            Show all styles
          </button>
        )}
        {!trimmed && view !== "category" && (
          <button
            type="button"
            onClick={onBrowseCategories}
            className="px-4 py-2 rounded-full bg-[var(--accent)] text-white text-sm font-semibold hover:bg-[var(--accent-hover)] transition-colors"
          >
            Browse categories
          </button>
        )}
      </div>
    </div>
  );
}
