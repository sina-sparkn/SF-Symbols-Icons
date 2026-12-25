import { useState, useRef } from "react";
import type { SymbolCollection } from "@/store/library";
import type { LibraryView } from "@/types/symbol";

type LibraryHeaderProps = {
  view: LibraryView;
  favoritesCount: number;
  recentCount: number;
  collections: SymbolCollection[];
  activeCollectionId: string | null;
  onBackToAll: () => void;
  onSelectView: (view: LibraryView, collectionId?: string) => void;
  onCreateCollection: (name: string) => void;
  onDeleteCollection: (id: string) => void;
  onClearRecent: () => void;
};

export function LibraryHeader({
  view,
  favoritesCount,
  recentCount,
  collections,
  activeCollectionId,
  onBackToAll,
  onSelectView,
  onCreateCollection,
  onDeleteCollection,
  onClearRecent,
}: LibraryHeaderProps) {
  const [creating, setCreating] = useState(false);
  const [draftName, setDraftName] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const submitCollection = () => {
    const clean = draftName.trim();
    if (!clean) return;
    onCreateCollection(clean);
    setDraftName("");
    setCreating(false);
  };

  return (
    <section
      id="library"
      className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pt-6 pb-5"
    >
      <button
        type="button"
        onClick={onBackToAll}
        className="group inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] transition-colors mb-4"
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
        All symbols
      </button>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(2rem,4.2vw,3rem)] font-bold tracking-[-0.035em] leading-[1.08] text-[var(--ink)]">
            Library
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-subtle)]">
            Your saved favorites, recent views, and custom collections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={view === "favorites"}
            onClick={() => onSelectView("favorites")}
            className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors inline-flex items-center gap-1.5 ${
              view === "favorites"
                ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]"
            }`}
          >
            Favorites
            <span className="tabular-nums opacity-80">{favoritesCount}</span>
          </button>

          <button
            type="button"
            aria-pressed={view === "recent"}
            onClick={() => onSelectView("recent")}
            className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors inline-flex items-center gap-1.5 ${
              view === "recent"
                ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]"
            }`}
          >
            Recent
            <span className="tabular-nums opacity-80">{recentCount}</span>
          </button>

          {view === "recent" && recentCount > 0 && (
            <button
              type="button"
              onClick={onClearRecent}
              className="px-2.5 py-1.5 rounded-full text-xs font-medium text-[var(--muted)] hover:text-[var(--danger)] transition-colors"
            >
              Clear history
            </button>
          )}

          {collections.map((col) => {
            const active = view === "collection" && activeCollectionId === col.id;
            return (
              <div
                key={col.id}
                className={`inline-flex items-center rounded-full border text-xs sm:text-sm font-medium transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                    : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)]"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectView("collection", col.id)}
                  className="pl-3.5 pr-1.5 py-1.5 hover:text-[var(--ink)] transition-colors inline-flex items-center gap-1.5"
                  style={active ? { color: "#fff" } : undefined}
                >
                  <span className="max-w-[140px] truncate">{col.name}</span>
                  <span className="tabular-nums opacity-75">
                    {col.symbols.length}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete collection ${col.name}`}
                  onClick={() => onDeleteCollection(col.id)}
                  className="pr-2.5 pl-0.5 py-1.5 opacity-65 hover:opacity-100 transition-opacity"
                >
                  <svg
                    width="11"
                    height="11"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            );
          })}

          {creating ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitCollection();
              }}
              className="inline-flex items-center gap-1.5"
            >
              <input
                ref={inputRef}
                type="text"
                value={draftName}
                maxLength={40}
                autoFocus
                placeholder="Collection name"
                aria-label="New collection name"
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setCreating(false);
                    setDraftName("");
                  }
                }}
                className="w-36 px-3 py-1.5 rounded-full text-xs bg-[var(--surface)] border border-[var(--accent)] text-[var(--ink)] focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] text-xs font-semibold hover:bg-[var(--accent)] hover:text-white transition-colors"
              >
                Save
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCreating(true);
                window.setTimeout(() => inputRef.current?.focus(), 0);
              }}
              className="px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium border border-dashed border-[var(--line-strong)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
            >
              + New collection
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
