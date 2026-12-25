import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  COLOR_TTL_MS,
  DEFAULT_TINT_COLOR,
  MAX_BULK_EXPORT_COUNT,
} from "@/constants/symbols";
import { useLibraryStore } from "@/store/library";
import { usePreferencesStore } from "@/store/preferences";
import { useSearchStore } from "@/store/search";

describe("domain stores", () => {
  beforeEach(() => {
    localStorage.clear();
    usePreferencesStore.setState({
      category: "accessibility",
      selectedOption: "All",
      previewSize: 36,
      gridDensity: "comfortable",
      inspectorSize: 84,
      inspectorColor: DEFAULT_TINT_COLOR,
      inspectorColorSetAt: null,
      inspectorSurface: "light",
      showGuides: true,
      theme: "system",
    });
    useLibraryStore.setState({
      favorites: [],
      recent: [],
      collections: [],
      bulkMode: false,
      bulkSelected: [],
    });
    useSearchStore.setState({ recentSearches: [] });
  });

  it("validates color hex and expires persisted tint after 24 hours", () => {
    const store = usePreferencesStore.getState();
    store.setInspectorColor("#30e8c0");
    expect(usePreferencesStore.getState().inspectorColor).toBe("#30E8C0");
    expect(usePreferencesStore.getState().inspectorColorSetAt).not.toBeNull();

    store.setInspectorColor("not-a-hex");
    expect(usePreferencesStore.getState().inspectorColor).toBe(DEFAULT_TINT_COLOR);

    const expiredPayload = {
      state: {
        inspectorColor: "#E11D48",
        inspectorColorSetAt: Date.now() - COLOR_TTL_MS - 1000,
        category: "weather",
        previewSize: 999,
      },
      version: 2,
    };
    const merged = usePreferencesStore.persist
      .getOptions()
      .merge?.(expiredPayload.state, usePreferencesStore.getState());
    expect(merged?.inspectorColor).toBe(DEFAULT_TINT_COLOR);
    expect(merged?.category).toBe("weather");
    expect(merged?.previewSize).toBe(72); // clamped

    const freshPayload = {
      inspectorColor: "#E11D48",
      inspectorColorSetAt: Date.now() - 1000,
    };
    const mergedFresh = usePreferencesStore.persist
      .getOptions()
      .merge?.(freshPayload, usePreferencesStore.getState());
    expect(mergedFresh?.inspectorColor).toBe("#E11D48");
  });

  it("manages favorites, capped recent history, collections, and bulk selection", () => {
    const lib = useLibraryStore.getState();
    lib.toggleFavorite("sfHeart");
    expect(useLibraryStore.getState().isFavorite("sfHeart")).toBe(true);
    lib.toggleFavorite("sfHeart");
    expect(useLibraryStore.getState().isFavorite("sfHeart")).toBe(false);

    for (let i = 0; i < 30; i++) {
      useLibraryStore.getState().addRecent(`sfIcon${i}`);
    }
    expect(useLibraryStore.getState().recent).toHaveLength(24);
    expect(useLibraryStore.getState().recent[0]).toBe("sfIcon29");

    const col = lib.createCollection("Nav icons");
    expect(col).not.toBeNull();
    if (col) {
      lib.toggleSymbolInCollection(col.id, "sfHeart");
      expect(useLibraryStore.getState().collections[0]?.symbols).toEqual([
        "sfHeart",
      ]);
      lib.deleteCollection(col.id);
      expect(useLibraryStore.getState().collections).toHaveLength(0);
    }

    lib.toggleBulkSelected("sfStar");
    expect(useLibraryStore.getState().bulkSelected).toEqual(["sfStar"]);
    const many = Array.from({ length: 40 }, (_, i) => `sfBulk${i}`);
    lib.selectAllBulk(many);
    expect(useLibraryStore.getState().bulkSelected).toHaveLength(
      MAX_BULK_EXPORT_COUNT
    );
    lib.toggleBulkSelected("sfExtraBeyondCap");
    expect(useLibraryStore.getState().bulkSelected).toHaveLength(
      MAX_BULK_EXPORT_COUNT
    );
    lib.clearBulkSelected();
    expect(useLibraryStore.getState().bulkSelected).toEqual([]);
  });

  it("deduplicates and caps recent searches at 8", () => {
    const s = useSearchStore.getState();
    for (let i = 0; i < 10; i++) s.addSearch(`query${i}`);
    s.addSearch("QUERY5");
    const list = useSearchStore.getState().recentSearches;
    expect(list).toHaveLength(8);
    expect(list[0]).toBe("QUERY5");
    vi.restoreAllMocks();
  });
});
