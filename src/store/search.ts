import { create } from "zustand";
import { persist } from "zustand/middleware";

const MAX_RECENT_SEARCHES = 8;

type SearchHistoryState = {
  recentSearches: string[];
  addSearch: (query: string) => void;
  removeSearch: (query: string) => void;
  clearSearches: () => void;
};

export const useSearchStore = create<SearchHistoryState>()(
  persist(
    (set) => ({
      recentSearches: [],
      addSearch: (query) => {
        const clean = query.trim().slice(0, 80);
        if (clean.length < 2) return;
        set((s) => ({
          recentSearches: [
            clean,
            ...s.recentSearches.filter(
              (item) => item.toLowerCase() !== clean.toLowerCase()
            ),
          ].slice(0, MAX_RECENT_SEARCHES),
        }));
      },
      removeSearch: (query) =>
        set((s) => ({
          recentSearches: s.recentSearches.filter((item) => item !== query),
        })),
      clearSearches: () => set({ recentSearches: [] }),
    }),
    {
      name: "sf-symbols-search-history",
      version: 1,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SearchHistoryState>;
        const list = Array.isArray(p.recentSearches)
          ? p.recentSearches
              .filter((q): q is string => typeof q === "string" && q.trim().length >= 2)
              .slice(0, MAX_RECENT_SEARCHES)
          : [];
        return { ...current, recentSearches: list };
      },
    }
  )
);
