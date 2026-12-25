import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MAX_BULK_EXPORT_COUNT } from "@/constants/symbols";

const MAX_RECENT = 24;
const MAX_COLLECTIONS = 20;

export type SymbolCollection = {
  id: string;
  name: string;
  symbols: string[];
  createdAt: number;
};

type LibraryState = {
  favorites: string[];
  recent: string[];
  collections: SymbolCollection[];
  bulkMode: boolean;
  bulkSelected: string[];
  toggleFavorite: (iconName: string) => void;
  isFavorite: (iconName: string) => boolean;
  addRecent: (iconName: string) => void;
  clearRecent: () => void;
  createCollection: (name: string) => SymbolCollection | null;
  deleteCollection: (id: string) => void;
  toggleSymbolInCollection: (collectionId: string, iconName: string) => void;
  addSymbolsToCollection: (collectionId: string, iconNames: string[]) => void;
  setBulkMode: (active: boolean) => void;
  toggleBulkSelected: (iconName: string) => void;
  selectAllBulk: (iconNames: string[]) => void;
  clearBulkSelected: () => void;
};

function sanitizeNames(raw: unknown, max = 500): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim() && !seen.has(item)) {
      seen.add(item);
      out.push(item);
      if (out.length >= max) break;
    }
  }
  return out;
}

function sanitizeCollections(raw: unknown): SymbolCollection[] {
  if (!Array.isArray(raw)) return [];
  const out: SymbolCollection[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as SymbolCollection).id === "string" &&
      typeof (item as SymbolCollection).name === "string" &&
      (item as SymbolCollection).name.trim()
    ) {
      out.push({
        id: (item as SymbolCollection).id,
        name: (item as SymbolCollection).name.trim().slice(0, 40),
        symbols: sanitizeNames((item as SymbolCollection).symbols, 500),
        createdAt:
          typeof (item as SymbolCollection).createdAt === "number"
            ? (item as SymbolCollection).createdAt
            : Date.now(),
      });
      if (out.length >= MAX_COLLECTIONS) break;
    }
  }
  return out;
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      favorites: [],
      recent: [],
      collections: [],
      bulkMode: false,
      bulkSelected: [],

      toggleFavorite: (iconName) =>
        set((s) => {
          const exists = s.favorites.includes(iconName);
          return {
            favorites: exists
              ? s.favorites.filter((n) => n !== iconName)
              : [iconName, ...s.favorites],
          };
        }),

      isFavorite: (iconName) => get().favorites.includes(iconName),

      addRecent: (iconName) =>
        set((s) => ({
          recent: [iconName, ...s.recent.filter((n) => n !== iconName)].slice(
            0,
            MAX_RECENT
          ),
        })),

      clearRecent: () => set({ recent: [] }),

      createCollection: (name) => {
        const clean = name.trim().slice(0, 40);
        if (!clean || get().collections.length >= MAX_COLLECTIONS) return null;
        const collection: SymbolCollection = {
          id: `col-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name: clean,
          symbols: [],
          createdAt: Date.now(),
        };
        set((s) => ({ collections: [...s.collections, collection] }));
        return collection;
      },

      deleteCollection: (id) =>
        set((s) => ({
          collections: s.collections.filter((c) => c.id !== id),
        })),

      toggleSymbolInCollection: (collectionId, iconName) =>
        set((s) => ({
          collections: s.collections.map((c) => {
            if (c.id !== collectionId) return c;
            const has = c.symbols.includes(iconName);
            return {
              ...c,
              symbols: has
                ? c.symbols.filter((n) => n !== iconName)
                : [iconName, ...c.symbols],
            };
          }),
        })),

      addSymbolsToCollection: (collectionId, iconNames) =>
        set((s) => ({
          collections: s.collections.map((c) => {
            if (c.id !== collectionId) return c;
            const merged = sanitizeNames([...iconNames, ...c.symbols], 500);
            return { ...c, symbols: merged };
          }),
        })),

      setBulkMode: (bulkMode) =>
        set((s) => ({
          bulkMode,
          bulkSelected: bulkMode ? s.bulkSelected : [],
        })),

      toggleBulkSelected: (iconName) =>
        set((s) => {
          const exists = s.bulkSelected.includes(iconName);
          if (!exists && s.bulkSelected.length >= MAX_BULK_EXPORT_COUNT) {
            return { bulkMode: true };
          }
          const next = exists
            ? s.bulkSelected.filter((n) => n !== iconName)
            : [...s.bulkSelected, iconName];
          return { bulkSelected: next, bulkMode: s.bulkMode || next.length > 0 };
        }),

      selectAllBulk: (iconNames) =>
        set((s) => ({
          bulkMode: true,
          bulkSelected: sanitizeNames(
            [...s.bulkSelected, ...iconNames],
            MAX_BULK_EXPORT_COUNT
          ),
        })),

      clearBulkSelected: () => set({ bulkSelected: [], bulkMode: false }),
    }),
    {
      name: "sf-symbols-library",
      version: 1,
      partialize: (state) => ({
        favorites: state.favorites,
        recent: state.recent,
        collections: state.collections,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<LibraryState>;
        return {
          ...current,
          favorites: sanitizeNames(p.favorites, 500),
          recent: sanitizeNames(p.recent, MAX_RECENT),
          collections: sanitizeCollections(p.collections),
        };
      },
    }
  )
);
