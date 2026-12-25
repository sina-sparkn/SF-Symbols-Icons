import { useState, useRef } from "react";
import { Categories } from "@/constants/symbols";
import type { SymbolCollection } from "@/store/library";
import type { LibraryView } from "@/types/symbol";

type CategoryRailProps = {
  view: LibraryView;
  category: string;
  favoritesCount: number;
  recentCount: number;
  collections: SymbolCollection[];
  activeCollectionId: string | null;
  onSelectCategory: (category: string) => void;
  onSelectView: (view: LibraryView, collectionId?: string) => void;
  onCreateCollection: (name: string) => void;
  onDeleteCollection: (id: string) => void;
  onClearRecent: () => void;
};

export function CategoryRail({
  view,
  category,
  favoritesCount,
  recentCount,
  collections,
  activeCollectionId,
  onSelectCategory,
  onSelectView,
  onCreateCollection,
  onDeleteCollection,
  onClearRecent,
}: CategoryRailProps) {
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
      className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pb-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Categories
            <span className="ml-2 font-normal text-[var(--muted)]">
              {Categories.length}
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={view === "favorites"}
            onClick={() => onSelectView("favorites")}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
              view === "favorites"
                ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)]"
            }`}
          >
            Favorites
            <span className="tabular-nums opacity-80">{favoritesCount}</span>
          </button>

          <button
            type="button"
            aria-pressed={view === "recent"}
            onClick={() => onSelectView("recent")}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
              view === "recent"
                ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)]"
            }`}
          >
            Recent
            <span className="tabular-nums opacity-80">{recentCount}</span>
          </button>

          {view === "recent" && recentCount > 0 && (
            <button
              type="button"
              onClick={onClearRecent}
              className="px-2.5 py-1 rounded-full text-xs font-medium text-[var(--muted)] hover:text-[var(--danger)] transition-colors"
            >
              Clear history
            </button>
          )}

          {collections.map((col) => {
            const active = view === "collection" && activeCollectionId === col.id;
            return (
              <div
                key={col.id}
                className={`inline-flex items-center rounded-full border text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                    : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)]"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectView("collection", col.id)}
                  className="pl-3 pr-1.5 py-1 hover:text-[var(--ink)] transition-colors inline-flex items-center gap-1"
                  style={active ? { color: "#fff" } : undefined}
                >
                  <span className="max-w-[110px] truncate">{col.name}</span>
                  <span className="tabular-nums opacity-75">
                    {col.symbols.length}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete collection ${col.name}`}
                  onClick={() => onDeleteCollection(col.id)}
                  className="pr-2 pl-0.5 py-1 opacity-65 hover:opacity-100 transition-opacity"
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
              className="inline-flex items-center gap-1"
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
                className="w-32 px-2.5 py-1 rounded-full text-xs bg-[var(--surface)] border border-[var(--accent)] text-[var(--ink)] focus:outline-none"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] text-xs font-semibold hover:bg-[var(--accent)] hover:text-white transition-colors"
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
              className="px-2.5 py-1 rounded-full text-xs font-medium border border-dashed border-[var(--line-strong)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
            >
              + New collection
            </button>
          )}
        </div>
      </div>

      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[var(--paper)] to-transparent z-10" />
        <div className="category-scroll flex items-center gap-1.5 overflow-x-auto pb-2">
          {Categories.map((item) => {
            const isActive = view === "category" && category === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={isActive}
                onClick={(e) => {
                  onSelectCategory(item);
                  e.currentTarget.scrollIntoView({
                    behavior: "smooth",
                    inline: "center",
                    block: "nearest",
                  });
                }}
                className={`category-pill shrink-0 px-3.5 py-1.5 rounded-full text-sm font-medium capitalize transition-colors border ${
                  isActive
                    ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                    : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
