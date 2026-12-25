import { memo } from "react";
import { highlightSegments } from "@/lib/search/searchEngine";
import { toJsx } from "@/services/export";
import type { SymbolIcon } from "@/types/symbol";
import { GlyphSvg } from "./GlyphSvg";

type SymbolCardProps = {
  icon: SymbolIcon;
  previewSize: number;
  tintColor: string;
  searchQuery: string;
  isCopied: boolean;
  isFavorite: boolean;
  bulkMode: boolean;
  isSelected: boolean;
  onInspect: (icon: SymbolIcon) => void;
  onCopyJsx: (jsx: string, iconName: string) => void;
  onToggleFavorite: (iconName: string) => void;
  onToggleBulk: (iconName: string) => void;
};

export const SymbolCard = memo(function SymbolCard({
  icon,
  previewSize,
  tintColor,
  searchQuery,
  isCopied,
  isFavorite,
  bulkMode,
  isSelected,
  onInspect,
  onCopyJsx,
  onToggleFavorite,
  onToggleBulk,
}: SymbolCardProps) {
  const parts = searchQuery.trim()
    ? highlightSegments(icon.sourceName, searchQuery)
    : null;

  return (
    <article
      data-selected={isSelected ? "true" : "false"}
      className="symbol-card group relative rounded-2xl aspect-[1/1.02] flex flex-col overflow-hidden"
    >
      {/* Top-left bulk select checkbox (only shown when bulk mode is active or card hovered/focused) */}
      {(bulkMode || isSelected) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleBulk(icon.iconName);
          }}
          aria-label={
            isSelected
              ? `Deselect ${icon.sourceName}`
              : `Select ${icon.sourceName}`
          }
          aria-pressed={isSelected}
          data-active="true"
          className={`card-action-btn absolute top-2 left-2 z-10 w-6 h-6 rounded-md border flex items-center justify-center ${
            isSelected
              ? "bg-[var(--accent)] border-[var(--accent)] text-white"
              : "bg-[var(--surface-elevated)] border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
          }`}
        >
          {isSelected && (
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </button>
      )}

      {/* Top-right favorite toggle */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(icon.iconName);
        }}
        aria-label={
          isFavorite
            ? `Remove ${icon.sourceName} from favorites`
            : `Save ${icon.sourceName} to favorites`
        }
        aria-pressed={isFavorite}
        data-active={isFavorite ? "true" : "false"}
        className={`card-action-btn absolute top-2 right-2 z-10 w-6 h-6 rounded-md border flex items-center justify-center ${
          isFavorite
            ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
            : "bg-[var(--surface-elevated)] border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
        }`}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill={isFavorite ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      </button>

      <button
        type="button"
        onClick={() => (bulkMode ? onToggleBulk(icon.iconName) : onInspect(icon))}
        aria-label={
          bulkMode
            ? `${isSelected ? "Deselect" : "Select"} ${icon.sourceName}`
            : `Inspect ${icon.sourceName}`
        }
        data-card-main="true"
        className="flex-1 w-full flex flex-col items-center justify-between p-4 pb-3 focus:outline-none text-center"
      >
        <div
          style={{ color: tintColor }}
          className="flex-1 w-full min-h-0 flex items-center justify-center px-2 transition-colors duration-200"
        >
          <div className="symbol-glyph max-w-full max-h-full flex items-center justify-center">
            <GlyphSvg icon={icon} size={previewSize} />
          </div>
        </div>
        <span className="font-mono-code text-[11px] leading-snug text-[var(--muted)] w-full truncate">
          {parts
            ? parts.map((part, i) =>
                part.match ? (
                  <mark key={i} className="search-hl">
                    {part.text}
                  </mark>
                ) : (
                  <span key={i}>{part.text}</span>
                )
              )
            : icon.sourceName}
        </span>
      </button>

      {!bulkMode && (
        <button
          type="button"
          data-copied={isCopied ? "true" : "false"}
          onClick={(e) => {
            e.stopPropagation();
            onCopyJsx(toJsx(icon, 24, "currentColor"), icon.iconName);
          }}
          className={`quick-copy absolute inset-x-2.5 bottom-2.5 h-9 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold active:scale-[0.97] ${
            isCopied
              ? "bg-[var(--mint)] text-[#062922] shadow-[0_6px_16px_-6px_rgba(48,232,192,0.7)]"
              : "bg-[var(--ink)] text-[var(--ink-inverse)] hover:bg-[var(--accent)] hover:text-white shadow-[0_8px_20px_-10px_rgba(11,26,23,0.45)]"
          }`}
        >
          {isCopied ? (
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          ) : (
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          )}
          {isCopied ? "Copied" : "Copy JSX"}
        </button>
      )}
    </article>
  );
});
