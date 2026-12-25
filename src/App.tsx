import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import "./App.css";
import {
  CategoryKeyMap,
  ITEMS_PER_PAGE,
  MAX_BULK_EXPORT_COUNT,
  SKELETON_COUNT,
} from "@/constants/symbols";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useTheme } from "@/hooks/useTheme";
import { buildRouteUrl, parseRoute, type AppRoute } from "@/lib/router/routes";
import { buildSymbolIndex, searchSymbols } from "@/lib/search/searchEngine";
import { copyToClipboard } from "@/services/clipboard";
import {
  buildZipBlob,
  sanitizeFilename,
  toJsx,
  toSvg,
  triggerBlobDownload,
} from "@/services/export";
import {
  getCachedIcon,
  isFilledIcon,
  loadCategoryMappings,
  loadIconsBatch,
  resolveSymbolBySourceName,
} from "@/services/symbolRepository";
import { useLibraryStore } from "@/store/library";
import { usePreferencesStore } from "@/store/preferences";
import { useSearchStore } from "@/store/search";
import { useToastStore } from "@/store/toast";
import type {
  CategoryMappings,
  Filters,
  LibraryView,
  SearchScope,
  SymbolIcon,
  SymbolLoadFailure,
} from "@/types/symbol";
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

gsap.registerPlugin(useGSAP, ScrollTrigger);

function App() {
  const resolvedTheme = useTheme();
  const theme = usePreferencesStore((s) => s.theme);
  const setTheme = usePreferencesStore((s) => s.setTheme);

  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined"
      ? parseRoute(window.location.pathname, window.location.search)
      : { kind: "home", query: "", filter: "All", scope: "all", view: "category" }
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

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

  const navigateHome = useCallback(() => {
    window.history.pushState({}, "", "/");
    setRoute(parseRoute("/", ""));
  }, []);

  const navigateLibrary = useCallback(() => {
    window.history.pushState({}, "", "/library");
    setRoute(parseRoute("/library", ""));
  }, []);

  if (route.kind === "not-found") {
    return (
      <>
        <NotFound
          pathname={route.pathname}
          theme={resolvedTheme}
          onCycleTheme={cycleTheme}
          onGoHome={navigateHome}
          onOpenLibrary={navigateLibrary}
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
      onGoHome={navigateHome}
    />
  );
}

function SymbolsApp({
  route,
  resolvedTheme,
  onCycleTheme,
  onGoHome,
}: {
  route: Extract<AppRoute, { kind: "home" }>;
  resolvedTheme: "light" | "dark";
  onCycleTheme: () => void;
  onGoHome: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const backgroundRef = useRef<HTMLDivElement | null>(null);
  const specimenCardRef = useRef<HTMLDivElement | null>(null);
  const specimenGlyphRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const lastItemRef = useRef<HTMLDivElement | null>(null);
  const batchTriggersRef = useRef<ScrollTrigger[]>([]);
  const copyTimerRef = useRef<number | null>(null);
  const stepDirectionRef = useRef<-1 | 0 | 1>(0);
  const routeAppliedRef = useRef(false);
  const pendingSymbolRouteRef = useRef<string | null>(route.symbolSourceName ?? null);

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

  // Library store (favorites, recent, collections, bulk selection)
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
  const toggleSymbolInCollection = useLibraryStore((s) => s.toggleSymbolInCollection);
  const addSymbolsToCollection = useLibraryStore((s) => s.addSymbolsToCollection);
  const setBulkMode = useLibraryStore((s) => s.setBulkMode);
  const toggleBulkSelected = useLibraryStore((s) => s.toggleBulkSelected);
  const selectAllBulk = useLibraryStore((s) => s.selectAllBulk);
  const clearBulkSelected = useLibraryStore((s) => s.clearBulkSelected);

  // Search history store
  const recentSearches = useSearchStore((s) => s.recentSearches);
  const addSearch = useSearchStore((s) => s.addSearch);
  const removeSearch = useSearchStore((s) => s.removeSearch);
  const clearSearches = useSearchStore((s) => s.clearSearches);

  // Toast store
  const showToast = useToastStore((s) => s.show);

  // Local view state
  const [view, setView] = useState<LibraryView>(route.view);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(
    route.collectionId ?? null
  );
  const [mappings, setMappings] = useState<CategoryMappings | null>(null);
  const [allSymbolNames, setAllSymbolNames] = useState<string[]>([]);
  const [visibleIcons, setVisibleIcons] = useState<SymbolIcon[]>([]);
  const [failedItems, setFailedItems] = useState<SymbolLoadFailure[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState(route.query);
  const [searchScope, setSearchScope] = useState<SearchScope>(route.scope);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [copiedCard, setCopiedCard] = useState<string | null>(null);
  const [exportingZip, setExportingZip] = useState(false);

  // Inspector state
  const [selectedIcon, setSelectedIcon] = useState<SymbolIcon | null>(null);
  const [inspectorSource, setInspectorSource] = useState<"hero" | "grid">("grid");

  // Apply initial route params once (category/filter/query/scope/view)
  useEffect(() => {
    if (routeAppliedRef.current) return;
    routeAppliedRef.current = true;
    if (route.category) setCategory(route.category);
    if (route.filter !== "All") setSelectedOption(route.filter);
    setView(route.view);
    if (route.collectionId) setActiveCollectionId(route.collectionId);
    setSearchQuery(route.query);
    setSearchScope(route.scope);
  }, [route, setCategory, setSelectedOption]);

  // Sync URL back/forward route updates
  useEffect(() => {
    if (!routeAppliedRef.current) return;
    if (route.category && route.category !== category) {
      setCategory(route.category);
    }
    setView(route.view);
    setActiveCollectionId(route.collectionId ?? null);
    setSearchQuery(route.query);
    setSearchScope(route.scope);
    if (!route.symbolSourceName && selectedIcon) {
      setSelectedIcon(null);
    }
    // Intentionally react to browser route transitions only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.symbolSourceName, route.category, route.view, route.collectionId]);

  // Load category index once
  useEffect(() => {
    let active = true;
    setError(null);
    loadCategoryMappings(retryToken > 0)
      .then((data) => {
        if (!active) return;
        setMappings(data);
        setAllSymbolNames(Array.from(new Set(Object.values(data).flat())));
      })
      .catch((err) => {
        if (!active) return;
        console.error(err);
        setError(
          "Could not load the symbol index from the CDN. Check your connection and retry."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryToken]);

  // Open direct /symbol/:name route once index is loaded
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

  // Keep URL synchronized with current UI state (wait for initial deep-link symbol resolution)
  useEffect(() => {
    if (pendingSymbolRouteRef.current) return;
    const targetUrl = buildRouteUrl({
      category,
      symbolSourceName: selectedIcon?.sourceName ?? null,
      query: searchQuery,
      filter: selectedOption,
      scope: searchScope,
      view,
      collectionId: activeCollectionId,
    });
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (targetUrl !== currentUrl) {
      window.history.replaceState({}, "", targetUrl);
    }
  }, [
    category,
    selectedIcon?.sourceName,
    searchQuery,
    selectedOption,
    searchScope,
    view,
    activeCollectionId,
  ]);

  // Precomputed search index built once when mappings arrive
  const symbolIndex = useMemo(
    () => (mappings ? buildSymbolIndex(allSymbolNames, mappings) : undefined),
    [allSymbolNames, mappings]
  );

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === activeCollectionId) ?? null,
    [collections, activeCollectionId]
  );

  const baseNames = useMemo(() => {
    if (view === "favorites") return favorites;
    if (view === "recent") return recent;
    if (view === "collection") return activeCollection?.symbols ?? [];
    if (!mappings) return [];
    const key = CategoryKeyMap[category] ?? category;
    return mappings[key] ?? [];
  }, [view, favorites, recent, activeCollection, mappings, category]);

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

  // Fetch only the visible page slice with structured partial-failure tracking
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

    const needsFetch = pageNames.some((n) => !getCachedIcon(n));
    if (needsFetch) {
      if (currentPage === 1) setLoading(true);
      else setLoadingMore(true);
    }

    loadIconsBatch(pageNames)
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
        setError("Failed to load icon modules from the CDN.");
        setLoading(false);
        setLoadingMore(false);
      });

    return () => {
      active = false;
    };
  }, [pageNames, view, mappings, currentPage, retryToken]);

  // Cleanup copy timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Clear ScrollTrigger batches cleanly
  const clearCardBatches = useCallback(() => {
    for (const st of batchTriggersRef.current) st.kill();
    batchTriggersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearCardBatches();
  }, [clearCardBatches]);

  // Smooth infinite scroll via native IntersectionObserver
  useEffect(() => {
    const sentinel = lastItemRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loading && !loadingMore && hasMore) {
          setCurrentPage((prev) => prev + 1);
        }
      },
      { rootMargin: "320px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loading, loadingMore, hasMore]);

  // Refresh ScrollTrigger when rendered count changes
  useEffect(() => {
    const id = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => window.cancelAnimationFrame(id);
  }, [visibleIcons.length, loading]);

  // Smooth card reveal without flickering already-visible reused cards
  useEffect(() => {
    if (loading || visibleIcons.length === 0 || !gridRef.current) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const unqueued = Array.from(
      gridRef.current.querySelectorAll<HTMLElement>(
        ".symbol-card:not([data-reveal-queued])"
      )
    );
    if (unqueued.length === 0) return;
    unqueued.forEach((el) => el.setAttribute("data-reveal-queued", "true"));

    if (reduceMotion) {
      gsap.set(unqueued, { autoAlpha: 1, y: 0, scale: 1 });
      return;
    }

    gsap.set(unqueued, { autoAlpha: 0, y: 18, scale: 0.96 });
    const revealBatch = (batch: Element[]) => {
      gsap.to(batch, {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.45,
        stagger: { each: 0.025, from: "start" },
        ease: "power3.out",
        force3D: true,
        overwrite: "auto",
        clearProps: "transform,opacity,visibility",
      });
    };

    const created = ScrollTrigger.batch(unqueued, {
      start: "top bottom+=80",
      interval: 0.05,
      batchMax: 12,
      once: true,
      onEnter: revealBatch,
      onEnterBack: revealBatch,
    });
    batchTriggersRef.current.push(...created);
    ScrollTrigger.refresh();
  }, [loading, visibleIcons]);

  // Page-load GSAP choreography, hero cursor tilt, scroll parallax & back-to-top ring
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          canHover: "(hover: hover) and (pointer: fine)",
        },
        (context) => {
          const reduceMotion = Boolean(context.conditions?.reduceMotion);
          const canHover = Boolean(context.conditions?.canHover);

          if (!reduceMotion) {
            const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
            tl.from(".hero-line", {
              yPercent: 105,
              duration: 0.78,
              stagger: 0.08,
            })
              .from(
                ".hero-fade",
                {
                  autoAlpha: 0,
                  y: 16,
                  duration: 0.6,
                  stagger: 0.06,
                  clearProps: "transform",
                },
                "-=0.45"
              )
              .from(
                ".specimen-stage",
                {
                  autoAlpha: 0,
                  scale: 0.94,
                  y: 20,
                  duration: 0.75,
                  clearProps: "transform",
                },
                "-=0.55"
              )
              .from(
                ".category-pill",
                {
                  autoAlpha: 0,
                  y: 10,
                  duration: 0.45,
                  stagger: { amount: 0.25, from: "start" },
                  ease: "power3.out",
                  clearProps: "transform,opacity,visibility",
                },
                "-=0.45"
              )
              .from(
                ".workbench-toolbar",
                {
                  autoAlpha: 0,
                  y: 8,
                  duration: 0.45,
                  ease: "power3.out",
                  clearProps: "transform,opacity,visibility",
                },
                "-=0.35"
              );
          }

          const card = specimenCardRef.current;
          if (card && canHover && !reduceMotion) {
            const rotX = gsap.quickTo(card, "rotationX", {
              duration: 0.45,
              ease: "power3.out",
            });
            const rotY = gsap.quickTo(card, "rotationY", {
              duration: 0.45,
              ease: "power3.out",
            });
            const glyphEl = specimenGlyphRef.current;
            const gX = glyphEl
              ? gsap.quickTo(glyphEl, "x", { duration: 0.45, ease: "power3.out" })
              : null;
            const gY = glyphEl
              ? gsap.quickTo(glyphEl, "y", { duration: 0.45, ease: "power3.out" })
              : null;

            const onMove = (e: PointerEvent) => {
              const rect = card.getBoundingClientRect();
              const nx = (e.clientX - rect.left) / rect.width - 0.5;
              const ny = (e.clientY - rect.top) / rect.height - 0.5;
              rotY(nx * 14);
              rotX(-ny * 12);
              gX?.(nx * 14);
              gY?.(ny * 10);
            };
            const onLeave = () => {
              rotX(0);
              rotY(0);
              gX?.(0);
              gY?.(0);
            };

            card.addEventListener("pointermove", onMove);
            card.addEventListener("pointerleave", onLeave);
            return () => {
              card.removeEventListener("pointermove", onMove);
              card.removeEventListener("pointerleave", onLeave);
            };
          }
        }
      );

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (specimenCardRef.current) {
          gsap.to(".specimen-parallax", {
            y: -34,
            ease: "none",
            scrollTrigger: {
              trigger: ".hero-section",
              start: "top top",
              end: "bottom top",
              scrub: 0.5,
            },
          });
        }
      });

      return () => mm.revert();
    },
    { scope: rootRef }
  );

  // Inspector helpers
  const inspectorIdx = selectedIcon
    ? visibleIcons.findIndex((i) => i.iconName === selectedIcon.iconName)
    : -1;

  const openInspector = useCallback(
    (icon: SymbolIcon, source: "hero" | "grid") => {
      stepDirectionRef.current = 0;
      setInspectorSource(source);
      setSelectedIcon(icon);
      addRecent(icon.iconName);
    },
    [addRecent]
  );

  const stepInspector = useCallback(
    (delta: -1 | 1) => {
      if (inspectorSource !== "grid" || visibleIcons.length < 2 || inspectorIdx === -1)
        return;
      stepDirectionRef.current = delta;
      const nextIdx =
        (inspectorIdx + delta + visibleIcons.length) % visibleIcons.length;
      const nextIcon = visibleIcons[nextIdx];
      setSelectedIcon(nextIcon);
      addRecent(nextIcon.iconName);
    },
    [inspectorSource, visibleIcons, inspectorIdx, addRecent]
  );

  useKeyboardShortcuts({
    isInspectorOpen: Boolean(selectedIcon),
    canStepInspector: inspectorSource === "grid",
    onFocusSearch: () => searchInputRef.current?.focus(),
    onCloseInspector: () => setSelectedIcon(null),
    onStepInspector: stepInspector,
  });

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

  const handleSelectCategory = useCallback(
    (next: string) => {
      setView("category");
      setActiveCollectionId(null);
      setCategory(next);
      setCurrentPage(1);
      setSearchQuery("");
    },
    [setCategory]
  );

  const handleSelectView = useCallback(
    (nextView: LibraryView, collectionId?: string) => {
      const isSameToggle =
        nextView !== "category" &&
        view === nextView &&
        (nextView !== "collection" || activeCollectionId === (collectionId ?? null));
      if (isSameToggle) {
        setView("category");
        setActiveCollectionId(null);
      } else {
        setView(nextView);
        setActiveCollectionId(collectionId ?? null);
      }
      setCurrentPage(1);
      setSearchQuery("");
    },
    [view, activeCollectionId]
  );

  const handleFilterChange = useCallback(
    (next: Filters) => {
      setSelectedOption(next);
      setCurrentPage(1);
    },
    [setSelectedOption]
  );

  const handleExportZip = useCallback(async () => {
    if (bulkSelected.length === 0 || exportingZip) return;
    const cappedSelection = bulkSelected.slice(0, MAX_BULK_EXPORT_COUNT);
    if (bulkSelected.length > MAX_BULK_EXPORT_COUNT) {
      showToast(
        `Export capped at ${MAX_BULK_EXPORT_COUNT} symbols per archive under Apple licensing terms`
      );
    }
    setExportingZip(true);
    try {
      const res = await loadIconsBatch(cappedSelection);
      if (res.loaded.length === 0) {
        showToast("Could not load selected symbols", true);
        return;
      }
      const files: Array<{ name: string; content: string }> = [
        {
          name: "NOTICE.txt",
          content:
            "Exported from SF Symbols 2.0.\n\nWrapper package: @bradleyhodges/sfsymbols (MIT).\nArtwork: Apple SF Symbols are licensed by Apple Inc. for use on Apple platforms only (Xcode and Apple SDKs Agreement: https://www.apple.com/legal/sla/docs/xcode.pdf).\n",
        },
      ];
      for (const icon of res.loaded) {
        const base = sanitizeFilename(icon.sourceName);
        files.push({
          name: `svg/${base}.svg`,
          content: toSvg(icon, { size: inspectorSize, color: inspectorColor }),
        });
        files.push({
          name: `jsx/${base}.jsx`,
          content: toJsx(icon, { size: inspectorSize, color: "currentColor" }),
        });
      }
      const blob = buildZipBlob(files);
      triggerBlobDownload(blob, `sf-symbols-${res.loaded.length}.zip`);
      const suffix =
        res.failed.length > 0 ? ` (${res.failed.length} skipped)` : "";
      showToast(`Exported ${res.loaded.length} symbols${suffix}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "ZIP export failed", true);
    } finally {
      setExportingZip(false);
    }
  }, [bulkSelected, exportingZip, inspectorSize, inspectorColor, showToast]);

  const handleCopyBulkNames = useCallback(async () => {
    const names = bulkSelected
      .map((id) => getCachedIcon(id)?.sourceName ?? id)
      .join("\n");
    await handleCopy(names, `Copied ${bulkSelected.length} names`);
  }, [bulkSelected, handleCopy]);

  const gridClass =
    "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3";

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  const bulkSet = useMemo(() => new Set(bulkSelected), [bulkSelected]);
  // Adapt default dark ink automatically in dark mode while respecting any custom tint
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
            handleSelectCategory(category);
            onGoHome();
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
            onSelectView={(nextView, colId) => {
              // Inside /library, switching tabs stays on /library (clicking same tab does not jump away unexpectedly)
              if (nextView === "category") {
                handleSelectView("category");
              } else {
                setView(nextView);
                setActiveCollectionId(colId ?? null);
                setCurrentPage(1);
                setSearchQuery("");
              }
            }}
            onCreateCollection={(name) => {
              const col = createCollection(name);
              if (col) {
                showToast(`Created "${col.name}"`);
                setView("collection");
                setActiveCollectionId(col.id);
                setCurrentPage(1);
                setSearchQuery("");
              }
            }}
            onDeleteCollection={(id) => {
              deleteCollection(id);
              if (activeCollectionId === id) {
                setView("favorites");
                setActiveCollectionId(null);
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
          {/* Partial-failure banner (never silently drop failed icons) */}
          {!error && failedItems.length > 0 && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-[var(--line-strong)] bg-[var(--danger-soft)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink)]"
            >
              <span>
                {failedItems.length} symbol
                {failedItems.length === 1 ? "" : "s"} failed to load from the
                CDN ({failedItems.filter((f) => f.kind === "missing").length}{" "}
                missing).
              </span>
              <button
                type="button"
                onClick={() => setRetryToken((t) => t + 1)}
                className="px-3 py-1 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] font-semibold hover:bg-[var(--accent)] hover:text-white transition-colors"
              >
                Retry failed
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-16 text-center flex flex-col items-center gap-4">
              <p className="text-sm text-[var(--ink)] max-w-md">{error}</p>
              <button
                type="button"
                onClick={() => setRetryToken((t) => t + 1)}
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
            <div ref={gridRef} className={gridClass}>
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
                            `Maximum ${MAX_BULK_EXPORT_COUNT} symbols per bulk export (Apple licensing limit)`,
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

          <div ref={lastItemRef} aria-hidden="true" className="h-12 w-full" />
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
                `Maximum ${MAX_BULK_EXPORT_COUNT} symbols per bulk export (Apple licensing limit)`,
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
        isFavorite={selectedIcon ? favoriteSet.has(selectedIcon.iconName) : false}
        collections={collections}
        backgroundRef={backgroundRef}
        onClose={() => setSelectedIcon(null)}
        onStep={stepInspector}
        onSelectSymbol={(icon) => {
          stepDirectionRef.current = 0;
          setSelectedIcon(icon);
          addRecent(icon.iconName);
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
