import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import "./App.css";
import { MAX_BULK_EXPORT_COUNT, SKELETON_COUNT } from "@/constants/symbols";
import { useAppRoute } from "@/hooks/useAppRoute";
import { useBulkExport } from "@/hooks/useBulkExport";
import { useHeroMotion } from "@/hooks/useHeroMotion";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useSymbolLibrary } from "@/hooks/useSymbolLibrary";
import { useTheme } from "@/hooks/useTheme";
import type { AppRoute } from "@/lib/router/routes";
import { copyToClipboard } from "@/services/clipboard";
import {
  loadIconsBatch,
  resolveSymbolBySourceName,
} from "@/services/symbolRepository";
import { useLibraryStore } from "@/store/library";
import { usePreferencesStore } from "@/store/preferences";
import { useSearchStore } from "@/store/search";
import { useToastStore } from "@/store/toast";
import type { Filters, LibraryView, SearchScope, SymbolIcon } from "@/types/symbol";
import { Hero } from "@/components/hero/Hero";
import { InspectorDrawer } from "@/components/inspector/InspectorDrawer";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { BackToTop } from "@/components/library/BackToTop";
import { BulkBar } from "@/components/library/BulkBar";
import { CategoryRail } from "@/components/library/CategoryRail";
import { EmptyState } from "@/components/library/EmptyState";
import { LibraryHeader } from "@/components/library/LibraryHeader";
import { Toolbar } from "@/components/library/Toolbar";
import { SymbolCard } from "@/components/symbol-card/SymbolCard";
import { NotFound } from "@/components/ui/NotFound";
import { Toast } from "@/components/ui/Toast";

function App() {
  const resolvedTheme = useTheme();
  const theme = usePreferencesStore((s) => s.theme);
  const setTheme = usePreferencesStore((s) => s.setTheme);
  const { route, pushRoute, replaceRoute, navigateTo } = useAppRoute();

  const cycleTheme = useCallback(() => {
    const next =
      theme === "system"
        ? resolvedTheme === "dark"
          ? "light"
          : "dark"
        : theme === "dark"
          ? "light"
          : "dark";
    setTheme(next);
  }, [theme, resolvedTheme, setTheme]);

  if (route.kind === "not-found") {
    return (
      <>
        <NotFound
          pathname={route.pathname}
          theme={resolvedTheme}
          onCycleTheme={cycleTheme}
          onGoHome={() => navigateTo("/")}
          onOpenLibrary={() => navigateTo("/library")}
        />
        <Toast />
      </>
    );
  }

  return (
    <SymbolsApp
      route={route}
      resolvedTheme={resolvedTheme}
      onCycleTheme={cycleTheme}
      onPushRoute={pushRoute}
      onReplaceRoute={replaceRoute}
      onNavigateTo={navigateTo}
    />
  );
}

function SymbolsApp({
  route,
  resolvedTheme,
  onCycleTheme,
  onPushRoute,
  onReplaceRoute,
  onNavigateTo,
}: {
  route: Extract<AppRoute, { kind: "home" }>;
  resolvedTheme: "light" | "dark";
  onCycleTheme: () => void;
  onPushRoute: ReturnType<typeof useAppRoute>["pushRoute"];
  onReplaceRoute: ReturnType<typeof useAppRoute>["replaceRoute"];
  onNavigateTo: ReturnType<typeof useAppRoute>["navigateTo"];
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const backgroundRef = useRef<HTMLDivElement | null>(null);
  const specimenCardRef = useRef<HTMLDivElement | null>(null);
  const specimenGlyphRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const stepDirectionRef = useRef<-1 | 0 | 1>(0);
  const routeAppliedRef = useRef(false);
  const lastSyncedRouteRef = useRef<AppRoute>(route);
  const pendingSymbolRouteRef = useRef<string | null>(
    route.symbolSourceName ?? null
  );

  // Persisted preferences store
  const category = usePreferencesStore((s) => s.category);
  const selectedOption = usePreferencesStore((s) => s.selectedOption);
  const previewSize = usePreferencesStore((s) => s.previewSize);
  const inspectorSize = usePreferencesStore((s) => s.inspectorSize);
  const inspectorColor = usePreferencesStore((s) => s.inspectorColor);
  const inspectorSurface = usePreferencesStore((s) => s.inspectorSurface);
  const showGuides = usePreferencesStore((s) => s.showGuides);
  const setCategory = usePreferencesStore((s) => s.setCategory);
  const setSelectedOption = usePreferencesStore((s) => s.setSelectedOption);
  const setPreviewSize = usePreferencesStore((s) => s.setPreviewSize);
  const setInspectorSize = usePreferencesStore((s) => s.setInspectorSize);
  const setInspectorColor = usePreferencesStore((s) => s.setInspectorColor);
  const setInspectorSurface = usePreferencesStore((s) => s.setInspectorSurface);
  const toggleGuides = usePreferencesStore((s) => s.toggleGuides);

  // Library store
  const favorites = useLibraryStore((s) => s.favorites);
  const recent = useLibraryStore((s) => s.recent);
  const collections = useLibraryStore((s) => s.collections);
  const bulkMode = useLibraryStore((s) => s.bulkMode);
  const bulkSelected = useLibraryStore((s) => s.bulkSelected);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const addRecent = useLibraryStore((s) => s.addRecent);
  const clearRecent = useLibraryStore((s) => s.clearRecent);
  const createCollection = useLibraryStore((s) => s.createCollection);
  const deleteCollection = useLibraryStore((s) => s.deleteCollection);
  const toggleSymbolInCollection = useLibraryStore(
    (s) => s.toggleSymbolInCollection
  );
  const addSymbolsToCollection = useLibraryStore(
    (s) => s.addSymbolsToCollection
  );
  const setBulkMode = useLibraryStore((s) => s.setBulkMode);
  const toggleBulkSelected = useLibraryStore((s) => s.toggleBulkSelected);
  const selectAllBulk = useLibraryStore((s) => s.selectAllBulk);
  const clearBulkSelected = useLibraryStore((s) => s.clearBulkSelected);

  // Search history & toast stores
  const recentSearches = useSearchStore((s) => s.recentSearches);
  const addSearch = useSearchStore((s) => s.addSearch);
  const removeSearch = useSearchStore((s) => s.removeSearch);
  const clearSearches = useSearchStore((s) => s.clearSearches);
  const showToast = useToastStore((s) => s.show);

  // Local view & inspector state
  const [view, setView] = useState<LibraryView>(route.view);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(
    route.collectionId ?? null
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState(route.query);
  const [searchScope, setSearchScope] = useState<SearchScope>(route.scope);
  const [copiedCard, setCopiedCard] = useState<string | null>(null);
  const [selectedIcon, setSelectedIcon] = useState<SymbolIcon | null>(null);
  const [inspectorSource, setInspectorSource] = useState<"hero" | "grid">("grid");

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === activeCollectionId) ?? null,
    [collections, activeCollectionId]
  );

  // Symbol library loading, filtering, search, pagination & retry
  const {
    allSymbolNames,
    visibleIcons,
    filteredNames,
    failedItems,
    loading,
    loadingMore,
    error,
    retry,
    sentinelRef,
  } = useSymbolLibrary({
    view,
    category,
    favorites,
    recent,
    activeCollectionSymbols: activeCollection?.symbols ?? [],
    selectedOption,
    searchQuery,
    searchScope,
    currentPage,
    setCurrentPage,
  });

  // GSAP hero entrance, cursor tilt, parallax & card scroll reveals
  useHeroMotion({
    rootRef,
    specimenCardRef,
    specimenGlyphRef,
    gridRef,
    loading,
    visibleIcons,
  });

  // Apply initial route params once
  useEffect(() => {
    if (routeAppliedRef.current) return;
    routeAppliedRef.current = true;
    if (route.category) setCategory(route.category);
    // A deep link defines its own filter; only a bare "/" keeps the saved one
    if (window.location.pathname !== "/" || window.location.search) {
      setSelectedOption(route.filter);
    }
    setView(route.view);
    if (route.collectionId) setActiveCollectionId(route.collectionId);
    setSearchQuery(route.query);
    setSearchScope(route.scope);
  }, [route, setCategory, setSelectedOption]);

  // Sync browser Back/Forward route transitions
  useEffect(() => {
    if (!routeAppliedRef.current || lastSyncedRouteRef.current === route) return;
    lastSyncedRouteRef.current = route;
    if (route.category && route.category !== category) {
      setCategory(route.category);
    }
    setSelectedOption(route.filter);
    setCurrentPage(1);
    setView(route.view);
    setActiveCollectionId(route.collectionId ?? null);
    setSearchQuery(route.query);
    setSearchScope(route.scope);
    if (!route.symbolSourceName && selectedIcon) {
      setSelectedIcon(null);
    }
    // Intentionally react to browser route transitions only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  // Open direct /symbol/:name route once symbol index arrives
  useEffect(() => {
    if (!route.symbolSourceName || allSymbolNames.length === 0) return;
    const iconName = resolveSymbolBySourceName(
      allSymbolNames,
      route.symbolSourceName
    );
    if (!iconName) {
      pendingSymbolRouteRef.current = null;
      return;
    }
    let active = true;
    loadIconsBatch([iconName])
      .then((res) => {
        if (!active) return;
        pendingSymbolRouteRef.current = null;
        if (res.loaded[0]) {
          stepDirectionRef.current = 0;
          setInspectorSource("hero");
          setSelectedIcon(res.loaded[0]);
          addRecent(res.loaded[0].iconName);
        }
      })
      .catch(() => {
        if (active) pendingSymbolRouteRef.current = null;
      });
    return () => {
      active = false;
    };
  }, [route.symbolSourceName, allSymbolNames, addRecent]);

  // Use replaceState only for typing/filter/scope updates so Back skips keystrokes
  useEffect(() => {
    if (pendingSymbolRouteRef.current || selectedIcon) return;
    onReplaceRoute({
      category,
      symbolSourceName: null,
      query: searchQuery,
      filter: selectedOption,
      scope: searchScope,
      view,
      collectionId: activeCollectionId,
    });
  }, [
    category,
    searchQuery,
    selectedOption,
    searchScope,
    view,
    activeCollectionId,
    selectedIcon,
    onReplaceRoute,
  ]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = useCallback(
    async (text: string, label: string, cardId?: string) => {
      const res = await copyToClipboard(text);
      if (res.ok) {
        showToast(label);
        if (cardId) {
          if (copyTimerRef.current !== null) {
            window.clearTimeout(copyTimerRef.current);
          }
          setCopiedCard(cardId);
          copyTimerRef.current = window.setTimeout(() => {
            setCopiedCard(null);
          }, 1400);
        }
      } else {
        showToast(res.error ?? "Clipboard unavailable", true);
      }
    },
    [showToast]
  );

  const { exportingZip, handleExportZip, handleCopyBulkNames } = useBulkExport({
    bulkSelected,
    inspectorSize,
    inspectorColor,
    onCopy: handleCopy,
    onNotify: showToast,
  });

  // Inspector helpers (pushState when opening/closing so Back closes inspector cleanly!)
  const inspectorIdx = selectedIcon
    ? visibleIcons.findIndex((i) => i.iconName === selectedIcon.iconName)
    : -1;

  const openInspector = useCallback(
    (icon: SymbolIcon, source: "hero" | "grid") => {
      stepDirectionRef.current = 0;
      setInspectorSource(source);
      setSelectedIcon(icon);
      addRecent(icon.iconName);
      onPushRoute({
        category,
        symbolSourceName: icon.sourceName,
        query: searchQuery,
        filter: selectedOption,
        scope: searchScope,
        view,
        collectionId: activeCollectionId,
      });
    },
    [
      addRecent,
      onPushRoute,
      category,
      searchQuery,
      selectedOption,
      searchScope,
      view,
      activeCollectionId,
    ]
  );

  const closeInspector = useCallback(() => {
    setSelectedIcon(null);
    onPushRoute({
      category,
      symbolSourceName: null,
      query: searchQuery,
      filter: selectedOption,
      scope: searchScope,
      view,
      collectionId: activeCollectionId,
    });
  }, [
    onPushRoute,
    category,
    searchQuery,
    selectedOption,
    searchScope,
    view,
    activeCollectionId,
  ]);

  const stepInspector = useCallback(
    (delta: -1 | 1) => {
      if (
        inspectorSource !== "grid" ||
        visibleIcons.length < 2 ||
        inspectorIdx === -1
      ) {
        return;
      }
      stepDirectionRef.current = delta;
      const nextIdx =
        (inspectorIdx + delta + visibleIcons.length) % visibleIcons.length;
      const nextIcon = visibleIcons[nextIdx];
      setSelectedIcon(nextIcon);
      addRecent(nextIcon.iconName);
      onReplaceRoute({
        category,
        symbolSourceName: nextIcon.sourceName,
        query: searchQuery,
        filter: selectedOption,
        scope: searchScope,
        view,
        collectionId: activeCollectionId,
      });
    },
    [
      inspectorSource,
      visibleIcons,
      inspectorIdx,
      addRecent,
      onReplaceRoute,
      category,
      searchQuery,
      selectedOption,
      searchScope,
      view,
      activeCollectionId,
    ]
  );

  useKeyboardShortcuts({
    isInspectorOpen: Boolean(selectedIcon),
    canStepInspector: inspectorSource === "grid",
    onFocusSearch: () => searchInputRef.current?.focus(),
    onCloseInspector: closeInspector,
    onStepInspector: stepInspector,
  });

  // Navigation handlers using pushState so browser Back walks through categories/views
  const handleSelectCategory = useCallback(
    (next: string) => {
      setView("category");
      setActiveCollectionId(null);
      setCategory(next);
      setCurrentPage(1);
      setSearchQuery("");
      onPushRoute({
        category: next,
        symbolSourceName: null,
        query: "",
        filter: selectedOption,
        scope: searchScope,
        view: "category",
      });
    },
    [setCategory, onPushRoute, selectedOption, searchScope]
  );

  const handleSelectView = useCallback(
    (nextView: LibraryView, collectionId?: string) => {
      const nextColId = collectionId ?? null;
      setView(nextView);
      setActiveCollectionId(nextColId);
      setCurrentPage(1);
      setSearchQuery("");
      onPushRoute({
        category,
        symbolSourceName: null,
        query: "",
        filter: selectedOption,
        scope: searchScope,
        view: nextView,
        collectionId: nextColId,
      });
    },
    [onPushRoute, category, selectedOption, searchScope]
  );

  const handleFilterChange = useCallback(
    (next: Filters) => {
      setSelectedOption(next);
      setCurrentPage(1);
    },
    [setSelectedOption]
  );

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  const bulkSet = useMemo(() => new Set(bulkSelected), [bulkSelected]);
  const displayTintColor =
    resolvedTheme === "dark" && inspectorColor.toUpperCase() === "#0B1A17"
      ? "var(--ink)"
      : inspectorColor;

  return (
    <div ref={rootRef} className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      <div ref={backgroundRef}>
        <a href="#library" className="skip-link">
          Skip to symbols
        </a>

        <Header
          theme={resolvedTheme}
          isLibraryActive={view !== "category"}
          onCycleTheme={onCycleTheme}
          onGoHome={() => {
            setView("category");
            setActiveCollectionId(null);
            setCurrentPage(1);
            setSearchQuery("");
            onNavigateTo("/");
          }}
          onOpenLibrary={() => {
            if (view === "category") {
              handleSelectView("favorites");
              window.scrollTo({ top: 0, behavior: "auto" });
            } else {
              handleSelectView("category");
            }
          }}
        />

        {view === "category" ? (
          <>
            <Hero
              allSymbolNames={allSymbolNames}
              tintColor={displayTintColor}
              isInspectorOpen={Boolean(selectedIcon)}
              specimenCardRef={specimenCardRef}
              specimenGlyphRef={specimenGlyphRef}
              onBrowse={() => {
                document
                  .getElementById("library")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              onOpenInspector={(icon) => openInspector(icon, "hero")}
            />

            <CategoryRail
              category={category}
              onSelectCategory={handleSelectCategory}
            />
          </>
        ) : (
          <LibraryHeader
            view={view}
            favoritesCount={favorites.length}
            recentCount={recent.length}
            collections={collections}
            activeCollectionId={activeCollectionId}
            onBackToAll={() => handleSelectView("category")}
            onSelectView={(nextView, colId) => handleSelectView(nextView, colId)}
            onCreateCollection={(name) => {
              const col = createCollection(name);
              if (col) {
                showToast(`Created "${col.name}"`);
                handleSelectView("collection", col.id);
              }
            }}
            onDeleteCollection={(id) => {
              deleteCollection(id);
              if (activeCollectionId === id) {
                handleSelectView("favorites");
              }
              showToast("Deleted collection");
            }}
            onClearRecent={() => {
              clearRecent();
              showToast("Cleared recent history");
            }}
          />
        )}

        <Toolbar
          searchInputRef={searchInputRef}
          searchQuery={searchQuery}
          searchScope={searchScope}
          category={category}
          selectedOption={selectedOption}
          previewSize={previewSize}
          bulkMode={bulkMode}
          loading={loading}
          resultCount={filteredNames.length}
          recentSearches={recentSearches}
          onSearchChange={(val) => {
            setSearchQuery(val);
            setCurrentPage(1);
          }}
          onSearchCommit={addSearch}
          onClearSearch={() => {
            setSearchQuery("");
            setCurrentPage(1);
            searchInputRef.current?.focus();
          }}
          onToggleScope={() => {
            setSearchScope((s) => (s === "all" ? "category" : "all"));
            setCurrentPage(1);
          }}
          onFilterChange={handleFilterChange}
          onPreviewSizeChange={setPreviewSize}
          onToggleBulkMode={() => setBulkMode(!bulkMode)}
          onRemoveRecentSearch={removeSearch}
          onClearRecentSearches={clearSearches}
        />

        <main className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pt-8 pb-24">
          {!error && failedItems.length > 0 && (() => {
            const missingCount = failedItems.filter((f) => f.kind === "missing").length;
            const retryableCount = failedItems.length - missingCount;
            const allMissing = retryableCount === 0;
            const message = allMissing
              ? `${missingCount} symbol${missingCount === 1 ? " is" : "s are"} not available in this catalog.`
              : retryableCount === failedItems.length
                ? `${retryableCount} symbol${retryableCount === 1 ? "" : "s"} couldn't load right now. Try again or reload the page.`
                : `${retryableCount} symbol${retryableCount === 1 ? "" : "s"} couldn't load right now (${missingCount} unavailable).`;
            return (
              <div
                role="alert"
                className="mb-5 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--ink)]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full shrink-0 bg-[var(--danger)]"
                  />
                  <span className="text-[var(--muted)]">{message}</span>
                </div>
                {!allMissing && (
                  <button
                    type="button"
                    onClick={retry}
                    className="px-3.5 py-1.5 rounded-full bg-[var(--accent)] text-white text-xs font-semibold hover:bg-[var(--accent-hover)] transition-colors shrink-0"
                  >
                    Try again
                  </button>
                )}
              </div>
            );
          })()}

          {error && (
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-16 text-center flex flex-col items-center gap-4">
              <p className="text-sm text-[var(--ink)] max-w-md">{error}</p>
              <button
                type="button"
                onClick={retry}
                className="px-4 py-2 rounded-full bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors"
              >
                Retry
              </button>
            </div>
          )}

          {!error && !loading && filteredNames.length === 0 && (
            <EmptyState
              view={view}
              collectionName={activeCollection?.name}
              category={category}
              searchQuery={searchQuery}
              searchScope={searchScope}
              selectedOption={selectedOption}
              onSelectSuggestion={(term) => {
                setSearchScope("all");
                setSearchQuery(term);
                addSearch(term);
                setCurrentPage(1);
              }}
              onSearchAll={() => {
                setSearchScope("all");
                setCurrentPage(1);
              }}
              onClearSearch={() => {
                setSearchQuery("");
                setCurrentPage(1);
                searchInputRef.current?.focus();
              }}
              onResetFilter={() => handleFilterChange("All")}
              onBrowseCategories={() => handleSelectView("category")}
            />
          )}

          {!error && (loading || filteredNames.length > 0) && (
            <div
              ref={gridRef}
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3"
            >
              {loading
                ? Array.from({ length: SKELETON_COUNT }, (_, idx) => (
                    <div
                      key={`skeleton-${idx}`}
                      className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] aspect-[1/1.02] p-4 flex flex-col items-center justify-between animate-pulse"
                    >
                      <div className="flex-1 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-lg bg-[var(--paper)]" />
                      </div>
                      <div className="h-3 w-2/3 rounded bg-[var(--paper)]" />
                    </div>
                  ))
                : visibleIcons.map((icon) => (
                    <SymbolCard
                      key={icon.iconName}
                      icon={icon}
                      previewSize={previewSize}
                      tintColor={displayTintColor}
                      searchQuery={searchQuery}
                      isCopied={copiedCard === icon.iconName}
                      isFavorite={favoriteSet.has(icon.iconName)}
                      bulkMode={bulkMode}
                      isSelected={bulkSet.has(icon.iconName)}
                      onInspect={(ic) => openInspector(ic, "grid")}
                      onCopyJsx={(jsx, name) =>
                        void handleCopy(jsx, "Copied JSX", name)
                      }
                      onToggleFavorite={(name) => {
                        const wasFav = favoriteSet.has(name);
                        toggleFavorite(name);
                        showToast(
                          wasFav ? "Removed favorite" : "Saved to favorites"
                        );
                      }}
                      onToggleBulk={(name) => {
                        if (
                          !bulkSet.has(name) &&
                          bulkSelected.length >= MAX_BULK_EXPORT_COUNT
                        ) {
                          showToast(
                            `Maximum ${MAX_BULK_EXPORT_COUNT} symbols per ZIP archive`,
                            true
                          );
                          return;
                        }
                        toggleBulkSelected(name);
                      }}
                    />
                  ))}

              {loadingMore &&
                Array.from({ length: 6 }, (_, idx) => (
                  <div
                    key={`more-skeleton-${idx}`}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] aspect-[1/1.02] p-4 flex flex-col items-center justify-between animate-pulse"
                  >
                    <div className="flex-1 flex items-center justify-center">
                      <div className="w-8 h-8 rounded-lg bg-[var(--paper)]" />
                    </div>
                    <div className="h-3 w-2/3 rounded bg-[var(--paper)]" />
                  </div>
                ))}
            </div>
          )}

          <div ref={sentinelRef} aria-hidden="true" className="h-12 w-full" />
        </main>

        <Footer />

        <BackToTop hidden={bulkMode} />
      </div>

      {bulkMode && (
        <BulkBar
          selectedCount={bulkSelected.length}
          visibleCount={visibleIcons.length}
          collections={collections}
          exporting={exportingZip}
          onSelectVisible={() => {
            const remaining = MAX_BULK_EXPORT_COUNT - bulkSelected.length;
            if (remaining <= 0) {
              showToast(
                `Maximum ${MAX_BULK_EXPORT_COUNT} symbols per ZIP archive`,
                true
              );
              return;
            }
            const next = visibleIcons
              .map((i) => i.iconName)
              .filter((n) => !bulkSet.has(n));
            if (next.length > remaining) {
              showToast(
                `Selected up to ${MAX_BULK_EXPORT_COUNT} symbols (export cap)`
              );
            }
            selectAllBulk(next.slice(0, remaining));
          }}
          onCopyNames={() => void handleCopyBulkNames()}
          onExportZip={() => void handleExportZip()}
          onAddToCollection={(colId) => {
            addSymbolsToCollection(colId, bulkSelected);
            const col = collections.find((c) => c.id === colId);
            showToast(
              `Added ${bulkSelected.length} to "${col?.name ?? "collection"}"`
            );
          }}
          onClear={clearBulkSelected}
        />
      )}

      <InspectorDrawer
        selectedIcon={selectedIcon}
        inspectorSource={inspectorSource}
        inspectorIdx={inspectorIdx}
        inspectorCount={visibleIcons.length}
        stepDirection={stepDirectionRef.current}
        allSymbolNames={allSymbolNames}
        inspectorSize={inspectorSize}
        inspectorColor={inspectorColor}
        inspectorSurface={inspectorSurface}
        showGuides={showGuides}
        isFavorite={
          selectedIcon ? favoriteSet.has(selectedIcon.iconName) : false
        }
        collections={collections}
        backgroundRef={backgroundRef}
        onClose={closeInspector}
        onStep={stepInspector}
        onSelectSymbol={(icon) => {
          stepDirectionRef.current = 0;
          setSelectedIcon(icon);
          addRecent(icon.iconName);
          onReplaceRoute({
            category,
            symbolSourceName: icon.sourceName,
            query: searchQuery,
            filter: selectedOption,
            scope: searchScope,
            view,
            collectionId: activeCollectionId,
          });
        }}
        onSizeChange={setInspectorSize}
        onColorChange={setInspectorColor}
        onSurfaceChange={setInspectorSurface}
        onToggleGuides={toggleGuides}
        onToggleFavorite={(name) => {
          const wasFav = favoriteSet.has(name);
          toggleFavorite(name);
          showToast(wasFav ? "Removed favorite" : "Saved to favorites");
        }}
        onToggleInCollection={(colId, iconName) => {
          toggleSymbolInCollection(colId, iconName);
          const col = collections.find((c) => c.id === colId);
          showToast(`Updated "${col?.name ?? "collection"}"`);
        }}
        onCopy={(text, label) => void handleCopy(text, label)}
      />

      <Toast />
    </div>
  );
}

export default App;
