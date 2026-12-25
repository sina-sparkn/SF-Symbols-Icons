import { MAX_BULK_EXPORT_COUNT } from "@/constants/symbols";
import type { SymbolCollection } from "@/store/library";

type BulkBarProps = {
  selectedCount: number;
  visibleCount: number;
  collections: SymbolCollection[];
  exporting: boolean;
  onSelectVisible: () => void;
  onCopyNames: () => void;
  onExportZip: () => void;
  onAddToCollection: (collectionId: string) => void;
  onClear: () => void;
};

export function BulkBar({
  selectedCount,
  visibleCount,
  collections,
  exporting,
  onSelectVisible,
  onCopyNames,
  onExportZip,
  onAddToCollection,
  onClear,
}: BulkBarProps) {
  const atLimit = selectedCount >= MAX_BULK_EXPORT_COUNT;
  const remaining = Math.max(0, MAX_BULK_EXPORT_COUNT - selectedCount);

  return (
    <div
      role="region"
      aria-label="Bulk selection actions"
      className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 pointer-events-none"
    >
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-elevated)] backdrop-blur-xl shadow-[0_20px_50px_-16px_rgba(0,0,0,0.35)]">
        <span
          title={`Limited to ${MAX_BULK_EXPORT_COUNT} symbols per export under Apple's licensing terms`}
          className="text-xs font-semibold text-[var(--ink)] px-1.5 tabular-nums whitespace-nowrap"
        >
          {selectedCount}/{MAX_BULK_EXPORT_COUNT} selected
        </span>

        {visibleCount > 0 && (
          <button
            type="button"
            disabled={atLimit}
            onClick={onSelectVisible}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            Select visible ({Math.min(visibleCount, remaining)})
          </button>
        )}

        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={onCopyNames}
          className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          Copy names
        </button>

        {collections.length > 0 && (
          <select
            aria-label="Add selected symbols to collection"
            disabled={selectedCount === 0}
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                onAddToCollection(e.target.value);
                e.target.value = "";
              }
            }}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] text-xs font-medium text-[var(--ink)] disabled:opacity-40 focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="" disabled>
              Add to collection…
            </option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          disabled={selectedCount === 0 || exporting}
          onClick={onExportZip}
          className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold hover:bg-[var(--accent-hover)] disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          {exporting ? "Building ZIP…" : "Export ZIP"}
        </button>

        <button
          type="button"
          onClick={onClear}
          className="px-2 py-1.5 rounded-lg text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] transition-colors"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
