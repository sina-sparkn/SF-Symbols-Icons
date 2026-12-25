import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CategoryKeyMap, ITEMS_PER_PAGE } from "@/constants/symbols";
import { buildSymbolIndex, searchSymbols } from "@/lib/search/searchEngine";
import {
  getCachedIcon,
  isFilledIcon,
  loadCategoryMappings,
  loadIconsBatch,
} from "@/services/symbolRepository";
import type {
  CategoryMappings,
  Filters,
  LibraryView,
  SearchScope,
  SymbolIcon,
  SymbolLoadFailure,
} from "@/types/symbol";

type UseSymbolLibraryParams = {
  view: LibraryView;
  category: string;
  favorites: string[];
  recent: string[];
  activeCollectionSymbols: string[];
  selectedOption: Filters;
  searchQuery: string;
  searchScope: SearchScope;
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
};

export function useSymbolLibrary({
  view,
  category,
  favorites,
  recent,
  activeCollectionSymbols,
  selectedOption,
  searchQuery,
  searchScope,
  currentPage,
  setCurrentPage,
}: UseSymbolLibraryParams) {
  const [mappings, setMappings] = useState<CategoryMappings | null>(null);
  const [allSymbolNames, setAllSymbolNames] = useState<string[]>([]);
  const [visibleIcons, setVisibleIcons] = useState<SymbolIcon[]>([]);
  const [failedItems, setFailedItems] = useState<SymbolLoadFailure[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const forceIndexRef = useRef(false);
  const forceBatchRef = useRef(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const retry = useCallback(() => {
    forceIndexRef.current = !mappings;
    forceBatchRef.current = true;
    setRetryToken((t) => t + 1);
  }, [mappings]);

  // Load category index once (or force refresh when Retry is clicked)
  useEffect(() => {
    let active = true;
    const forceRefresh = forceIndexRef.current;
    forceIndexRef.current = false;
    if (mappings && !forceRefresh) return;
    setError(null);
    loadCategoryMappings(forceRefresh)
      .then((data) => {
        if (!active) return;
        setMappings(data);
        setAllSymbolNames(Array.from(new Set(Object.values(data).flat())));
      })
      .catch((err) => {
        if (!active) return;
        console.error(err);
        setError("Could not load the symbol index. Check your connection and retry.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryToken, mappings]);

  const symbolIndex = useMemo(
    () => (mappings ? buildSymbolIndex(allSymbolNames, mappings) : undefined),
    [allSymbolNames, mappings]
  );

  const baseNames = useMemo(() => {
    if (view === "favorites") return favorites;
    if (view === "recent") return recent;
    if (view === "collection") return activeCollectionSymbols;
    if (!mappings) return [];
    const key = CategoryKeyMap[category] ?? category;
    return mappings[key] ?? [];
  }, [view, favorites, recent, activeCollectionSymbols, mappings, category]);

  const filteredNames = useMemo(() => {
    const query = searchQuery.trim();
    const pool =
      query && searchScope === "all" && view === "category" && allSymbolNames.length > 0
        ? allSymbolNames
        : baseNames;

    const styleFiltered = pool.filter((name) => {
      if (selectedOption === "Filled" && !isFilledIcon(name)) return false;
      if (selectedOption === "Outline" && isFilledIcon(name)) return false;
      return true;
    });

    if (!query) return styleFiltered;
    return searchSymbols(styleFiltered, query, symbolIndex);
  }, [
    allSymbolNames,
    baseNames,
    searchQuery,
    searchScope,
    view,
    selectedOption,
    symbolIndex,
  ]);

  const targetCount = currentPage * ITEMS_PER_PAGE;
  const pageNames = useMemo(
    () => filteredNames.slice(0, targetCount),
    [filteredNames, targetCount]
  );
  const hasMore = pageNames.length < filteredNames.length;

  // Fetch only the shards needed for the visible page slice
  useEffect(() => {
    let active = true;
    if (view === "category" && !mappings) return;
    if (pageNames.length === 0) {
      setVisibleIcons([]);
      setFailedItems([]);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const forceRefresh = forceBatchRef.current;
    forceBatchRef.current = false;
    const needsFetch = forceRefresh || pageNames.some((n) => !getCachedIcon(n));
    if (needsFetch) {
      if (currentPage === 1) setLoading(true);
      else setLoadingMore(true);
    }

    loadIconsBatch(pageNames, forceRefresh)
      .then((res) => {
        if (!active) return;
        setVisibleIcons(res.loaded);
        setFailedItems(res.failed);
        if (res.loaded.length === 0 && res.failed.length > 0) {
          setError(res.failed[0].message);
        } else {
          setError(null);
        }
        setLoading(false);
        setLoadingMore(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error(err);
        setError("Failed to load symbol data.");
        setLoading(false);
        setLoadingMore(false);
      });

    return () => {
      active = false;
    };
  }, [pageNames, view, mappings, currentPage, retryToken]);

  // Infinite scroll via IntersectionObserver (pause on non-missing failures)
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const blocked =
          error !== null || failedItems.some((f) => f.kind !== "missing");
        if (
          entries[0]?.isIntersecting &&
          !loading &&
          !loadingMore &&
          hasMore &&
          !blocked
        ) {
          setCurrentPage((prev) => prev + 1);
        }
      },
      { rootMargin: "320px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loading, loadingMore, hasMore, error, failedItems, setCurrentPage]);

  return {
    allSymbolNames,
    visibleIcons,
    filteredNames,
    failedItems,
    loading,
    loadingMore,
    error,
    retry,
    sentinelRef,
  };
}
