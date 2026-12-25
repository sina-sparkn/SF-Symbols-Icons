import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import "./App.css";
import { ColorPickerPopover } from "./ColorPickerPopover";
import { NotFound } from "./NotFound";
import { searchSymbols } from "./search";
import { type Filters, usePreferencesStore } from "./store";
import {
  Categories,
  CategoryKeyMap,
  HERO_SPECIMENS,
  INSPECTOR_SWATCHES,
  SKELETON_COUNT,
} from "./resurces";
import {
  type SymbolIcon,
  iconCache,
  isFilledIcon,
  loadCategoryMappings,
  loadIcons,
  toJsx,
  toSvg,
} from "./symbols";

gsap.registerPlugin(useGSAP, ScrollTrigger);

type ToastState = {
  message: string;
  isError: boolean;
  visible: boolean;
  id: number;
};

const ITEMS_PER_PAGE = 42;
const RING_RADIUS = 20;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const SUGGESTED_SEARCHES = ["heart", "arrow right", "email", "star", "sun", "lock"];

function isHomePath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return clean === "/";
}

// SF Symbols Regular glyphs share a ~20pt metric unit; scale from viewBox so every glyph keeps matching optical size & stroke weight
const SF_METRIC_UNIT = 20;

function GlyphSvg({
  icon,
  size,
  color,
  className,
}: {
  icon: SymbolIcon;
  size: number;
  color?: string;
  className?: string;
}) {
  const parts = icon.viewBox.trim().split(/\s+/).map(Number);
  const vbW = parts[2] || SF_METRIC_UNIT;
  const vbH = parts[3] || SF_METRIC_UNIT;
  const rawW = (vbW / SF_METRIC_UNIT) * size;
  const rawH = (vbH / SF_METRIC_UNIT) * size;
  const clamp = Math.min(1, (size * 1.55) / rawW, (size * 1.28) / rawH);

  return (
    <svg
      width={rawW * clamp}
      height={rawH * clamp}
      viewBox={icon.viewBox}
      fill={color ?? "currentColor"}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className ? `max-w-full max-h-full ${className}` : "max-w-full max-h-full"}
    >
      {icon.svgPathData.map((path, idx) => (
        <path
          key={idx}
          d={path.d}
          fill={path.fill}
          fillOpacity={path.fillOpacity}
        />
      ))}
    </svg>
  );
}

function App() {
  const [isNotFound, setIsNotFound] = useState(() =>
    typeof window !== "undefined" ? !isHomePath(window.location.pathname) : false
  );

  useEffect(() => {
    const onPopState = () => setIsNotFound(!isHomePath(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  if (isNotFound) {
    return (
      <NotFound
        onGoHome={() => {
          window.history.pushState({}, "", "/");
          setIsNotFound(false);
        }}
      />
    );
  }

  return <SymbolsApp />;
}

function SymbolsApp() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const specimenCardRef = useRef<HTMLDivElement | null>(null);
  const specimenGlyphRef = useRef<HTMLDivElement | null>(null);
  const specimenSwapRef = useRef<HTMLDivElement | null>(null);
  const specimenLabelRef = useRef<HTMLSpanElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const categoryBarRef = useRef<HTMLDivElement | null>(null);
  const segmentTrackRef = useRef<HTMLDivElement | null>(null);
  const segmentPillRef = useRef<HTMLDivElement | null>(null);
  const drawerMountedRef = useRef(false);
  const segmentRefs = useRef<Record<Filters, HTMLButtonElement | null>>({
    All: null,
    Outline: null,
    Filled: null,
  });
  const gridRef = useRef<HTMLDivElement | null>(null);
  const lastItemRef = useRef<HTMLDivElement | null>(null);
  const backToTopRef = useRef<HTMLButtonElement | null>(null);
  const progressCircleRef = useRef<SVGCircleElement | null>(null);
  const drawerWrapRef = useRef<HTMLDivElement | null>(null);
  const drawerBackdropRef = useRef<HTMLDivElement | null>(null);
  const drawerPanelRef = useRef<HTMLElement | null>(null);
  const inspectorGlyphRef = useRef<HTMLDivElement | null>(null);
  const inspectorTitleRef = useRef<HTMLButtonElement | null>(null);
  const stepDirectionRef = useRef<-1 | 0 | 1>(0);
  const toastRef = useRef<HTMLDivElement | null>(null);
  const toastIconRef = useRef<SVGPathElement | null>(null);
  const toastTlRef = useRef<gsap.core.Timeline | null>(null);
  const batchTriggersRef = useRef<ScrollTrigger[]>([]);
  const copyTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastAnimatedBatchRef = useRef("");

  // Hero specimen state (starts with instant icon, then cycles randomly across all 7,500+ icons)
  const [heroIcon, setHeroIcon] = useState<SymbolIcon | null>(null);
  const [isHeroHovered, setIsHeroHovered] = useState(false);
  const allIconNamesRef = useRef<string[]>([]);
  const nextHeroIconRef = useRef<SymbolIcon | null>(null);
  const heroCycleBusyRef = useRef(false);
  const heroSwapCountRef = useRef(0);

  // Persisted user preferences (Zustand + localStorage)
  const category = usePreferencesStore((s) => s.category);
  const selectedOption = usePreferencesStore((s) => s.selectedOption);
  const previewSize = usePreferencesStore((s) => s.previewSize);
  const inspectorSize = usePreferencesStore((s) => s.inspectorSize);
  const inspectorColor = usePreferencesStore((s) => s.inspectorColor);
  const showGuides = usePreferencesStore((s) => s.showGuides);
  const setCategory = usePreferencesStore((s) => s.setCategory);
  const setSelectedOption = usePreferencesStore((s) => s.setSelectedOption);
  const setPreviewSize = usePreferencesStore((s) => s.setPreviewSize);
  const setInspectorSize = usePreferencesStore((s) => s.setInspectorSize);
  const setInspectorColor = usePreferencesStore((s) => s.setInspectorColor);
  const toggleGuides = usePreferencesStore((s) => s.toggleGuides);

  // Library state
  const [allSymbolNames, setAllSymbolNames] = useState<string[]>([]);
  const [categoryNames, setCategoryNames] = useState<string[]>([]);
  const [visibleIcons, setVisibleIcons] = useState<SymbolIcon[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchScope, setSearchScope] = useState<"all" | "category">("all");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [copiedCard, setCopiedCard] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>({
    message: "",
    isError: false,
    visible: false,
    id: 0,
  });

  // Inspector drawer state
  const [selectedIcon, setSelectedIcon] = useState<SymbolIcon | null>(null);
  const [inspectorSource, setInspectorSource] = useState<"hero" | "grid">("grid");

  const isDrawerOpen = Boolean(selectedIcon);
  const inspectorList = visibleIcons;
  const inspectorIdx = selectedIcon
    ? inspectorList.findIndex((i) => i.iconName === selectedIcon.iconName)
    : -1;

  const openInspector = useCallback((icon: SymbolIcon, source: "hero" | "grid") => {
    stepDirectionRef.current = 0;
    setInspectorSource(source);
    setSelectedIcon(icon);
  }, []);

  const stepInspector = useCallback(
    (delta: -1 | 1) => {
      if (inspectorSource !== "grid" || inspectorList.length < 2 || inspectorIdx === -1) return;
      stepDirectionRef.current = delta;
      const nextIdx =
        (inspectorIdx + delta + inspectorList.length) % inspectorList.length;
      setSelectedIcon(inspectorList[nextIdx]);
    },
    [inspectorList, inspectorIdx, inspectorSource]
  );

  const showToast = useCallback((message: string, isError = false) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, isError, visible: true, id: Date.now() });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 1900);
  }, []);

  const pickRandomName = useCallback((exclude?: string): string | null => {
    const pool = allIconNamesRef.current;
    if (pool.length === 0) return null;
    if (pool.length === 1) return pool[0];
    let candidate = pool[Math.floor(Math.random() * pool.length)];
    if (candidate === exclude) {
      candidate = pool[(pool.indexOf(candidate) + 1) % pool.length];
    }
    return candidate;
  }, []);

  const prefetchNextHero = useCallback(
    async (exclude?: string) => {
      const nextName = pickRandomName(exclude);
      if (!nextName) return;
      try {
        const [icon] = await loadIcons([nextName]);
        if (icon) nextHeroIconRef.current = icon;
      } catch {
        // Silent prefetch failure; next cycle will retry
      }
    },
    [pickRandomName]
  );

  const applyHeroIconSmooth = useCallback((nextIcon: SymbolIcon) => {
    const swapEl = specimenSwapRef.current;
    const labelEl = specimenLabelRef.current;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!swapEl || reduceMotion) {
      setHeroIcon(nextIcon);
      heroCycleBusyRef.current = false;
      return;
    }

    const targets = labelEl ? [swapEl, labelEl] : [swapEl];
    gsap.to(targets, {
      autoAlpha: 0,
      scale: 0.9,
      y: -6,
      duration: 0.16,
      ease: "power2.in",
      force3D: true,
      overwrite: "auto",
      onComplete: () => {
        heroSwapCountRef.current += 1;
        setHeroIcon(nextIcon);
        // Incoming animation runs after React paints the new glyph (useEffect on heroIcon)
      },
    });
  }, []);

  const cycleHeroRandom = useCallback(async () => {
    if (heroCycleBusyRef.current) return;
    heroCycleBusyRef.current = true;

    const prefetched = nextHeroIconRef.current;
    if (prefetched) {
      nextHeroIconRef.current = null;
      applyHeroIconSmooth(prefetched);
      void prefetchNextHero(prefetched.iconName);
      return;
    }

    const nextName = pickRandomName(heroIcon?.iconName);
    if (!nextName) {
      heroCycleBusyRef.current = false;
      return;
    }
    try {
      const [icon] = await loadIcons([nextName]);
      if (icon) {
        applyHeroIconSmooth(icon);
        void prefetchNextHero(icon.iconName);
      } else {
        heroCycleBusyRef.current = false;
      }
    } catch {
      heroCycleBusyRef.current = false;
    }
  }, [applyHeroIconSmooth, heroIcon?.iconName, pickRandomName, prefetchNextHero]);

  // Seed instant hero icon and build the full deduplicated symbol pool for random cycling
  useEffect(() => {
    let active = true;
    loadIcons([HERO_SPECIMENS[0]])
      .then((icons) => {
        if (active && icons[0]) setHeroIcon(icons[0]);
      })
      .catch(() => {});

    loadCategoryMappings()
      .then((mappings) => {
        if (!active) return;
        const unique = Array.from(new Set(Object.values(mappings).flat()));
        allIconNamesRef.current = unique;
        setAllSymbolNames(unique);
        void prefetchNextHero(HERO_SPECIMENS[0]);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [prefetchNextHero]);

  // Gentle auto-cycle across all icons (paused while hovering or inspecting)
  useEffect(() => {
    if (!heroIcon || selectedIcon || isHeroHovered) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      void cycleHeroRandom();
    }, 3600);
    return () => window.clearInterval(timer);
  }, [heroIcon, selectedIcon, isHeroHovered, cycleHeroRandom]);

  // Smooth phase-2 entrance after hero glyph swaps in (never fights cursor parallax layer)
  useEffect(() => {
    if (heroSwapCountRef.current === 0) return;
    const swapEl = specimenSwapRef.current;
    const labelEl = specimenLabelRef.current;
    if (!swapEl) {
      heroCycleBusyRef.current = false;
      return;
    }
    const targets = labelEl ? [swapEl, labelEl] : [swapEl];
    gsap.fromTo(
      targets,
      { autoAlpha: 0, scale: 0.92, y: 6 },
      {
        autoAlpha: 1,
        scale: 1,
        y: 0,
        duration: 0.34,
        ease: "power3.out",
        force3D: true,
        overwrite: "auto",
        onComplete: () => {
          heroCycleBusyRef.current = false;
        },
      }
    );
  }, [heroIcon]);

  // Cleanup timers
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Clear ScrollTrigger batch tracking whenever category/filter/search view resets
  const clearCardBatches = useCallback(() => {
    for (const st of batchTriggersRef.current) st.kill();
    batchTriggersRef.current = [];
  }, []);

  // Load category index once and resolve the selected category's icon names
  useEffect(() => {
    let active = true;
    clearCardBatches();
    setLoading(true);
    setError(null);
    setCategoryNames([]);
    setVisibleIcons([]);
    setCurrentPage(1);
    setSearchQuery("");
    lastAnimatedBatchRef.current = "";

    loadCategoryMappings()
      .then((mappings) => {
        if (!active) return;
        const key = CategoryKeyMap[category] ?? category;
        const names = mappings[key] ?? [];
        setCategoryNames(names);
        if (names.length === 0) setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error(err);
        setError(
          "Could not load symbols from the CDN. Check your connection and retry."
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [category, retryToken, clearCardBatches]);

  const filteredNames = useMemo(() => {
    const query = searchQuery.trim();
    const basePool =
      query && searchScope === "all" && allSymbolNames.length > 0
        ? allSymbolNames
        : categoryNames;

    const styleFiltered = basePool.filter((name) => {
      if (selectedOption === "Filled" && !isFilledIcon(name)) return false;
      if (selectedOption === "Outline" && isFilledIcon(name)) return false;
      return true;
    });

    if (!query) return styleFiltered;
    return searchSymbols(styleFiltered, query);
  }, [allSymbolNames, categoryNames, searchQuery, searchScope, selectedOption]);

  const targetCount = currentPage * ITEMS_PER_PAGE;
  const pageNames = useMemo(
    () => filteredNames.slice(0, targetCount),
    [filteredNames, targetCount]
  );
  const hasMore = pageNames.length < filteredNames.length;

  // Fetch only the currently visible slice (cached per icon)
  useEffect(() => {
    let active = true;
    if (categoryNames.length === 0) return;
    if (pageNames.length === 0) {
      setVisibleIcons([]);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const needsFetch = pageNames.some((n) => !iconCache.has(n));
    if (needsFetch) {
      if (currentPage === 1) setLoading(true);
      else setLoadingMore(true);
    }

    loadIcons(pageNames)
      .then((icons) => {
        if (!active) return;
        setVisibleIcons(icons);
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
  }, [pageNames, categoryNames.length, currentPage]);

  // Infinite scroll via native IntersectionObserver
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

  // Refresh ScrollTrigger when icon count changes
  useEffect(() => {
    const id = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => window.cancelAnimationFrame(id);
  }, [visibleIcons.length, loading]);

  // Global keyboard shortcuts: '/' focuses search, Escape closes inspector, Left/Right step glyphs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (e.key === "/" && !inField && !selectedIcon) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && selectedIcon) {
        setSelectedIcon(null);
      } else if (
        selectedIcon &&
        inspectorSource === "grid" &&
        !inField &&
        (e.key === "ArrowRight" || e.key === "ArrowLeft")
      ) {
        e.preventDefault();
        stepInspector(e.key === "ArrowRight" ? 1 : -1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIcon, inspectorSource, stepInspector]);

  // Page-load GSAP choreography, hero cursor tilt, and scroll progress ring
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

          // Orchestrated hero entrance timeline
          if (!reduceMotion) {
            const tl = gsap.timeline({
              defaults: { ease: "power3.out" },
            });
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

          // Interactive cursor tilt on the hero specimen card (quickTo for 60fps)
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

      // Gentle scroll-linked lift on hero specimen plate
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

      // Back-to-top button visibility & live scroll progress ring
      const btn = backToTopRef.current;
      const ring = progressCircleRef.current;
      if (btn && ring) {
        gsap.set(btn, { autoAlpha: 0, scale: 0.88 });
        gsap.set(ring, {
          strokeDasharray: RING_CIRCUMFERENCE,
          strokeDashoffset: RING_CIRCUMFERENCE,
        });

        let shown = false;
        ScrollTrigger.create({
          start: 0,
          end: "max",
          onUpdate: (self) => {
            const offset = RING_CIRCUMFERENCE * (1 - self.progress);
            gsap.set(ring, { strokeDashoffset: offset });
            const shouldShow = self.scroll() > 360;
            if (shouldShow !== shown) {
              shown = shouldShow;
              gsap.to(btn, {
                autoAlpha: shouldShow ? 1 : 0,
                scale: shouldShow ? 1 : 0.88,
                duration: 0.25,
                ease: "power2.out",
                overwrite: "auto",
              });
            }
          },
        });
      }

      return () => mm.revert();
    },
    { scope: rootRef }
  );

  // Sliding active pill animation on All / Outline / Filled segmented control
  useEffect(() => {
    const positionPill = (instant: boolean) => {
      const activeBtn = segmentRefs.current[selectedOption];
      const pill = segmentPillRef.current;
      if (!activeBtn || !pill) return;
      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      gsap.to(pill, {
        x: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        duration: instant || prefersReduced ? 0 : 0.32,
        ease: "power3.out",
        overwrite: "auto",
      });
    };
    positionPill(false);
    const onResize = () => positionPill(true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [selectedOption]);

  // Smooth ScrollTrigger.batch() reveal for every card (initial load + infinite scroll pages)
  useEffect(() => {
    if (loading || visibleIcons.length === 0 || !gridRef.current) return;

    const batchKey = `${category}:${selectedOption}:${searchScope}:${searchQuery.trim()}`;
    const isFreshView = lastAnimatedBatchRef.current !== batchKey;
    if (isFreshView) {
      clearCardBatches();
      lastAnimatedBatchRef.current = batchKey;
      gridRef.current
        .querySelectorAll(".symbol-card")
        .forEach((el) => el.removeAttribute("data-reveal-queued"));
    }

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

    gsap.set(unqueued, { autoAlpha: 0, y: 20, scale: 0.96 });

    const revealBatch = (batch: Element[]) => {
      gsap.to(batch, {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.5,
        stagger: { each: 0.03, from: "start" },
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
  }, [loading, visibleIcons.length, category, selectedOption, searchScope, searchQuery, clearCardBatches]);

  // Clean up all batch ScrollTriggers on unmount
  useEffect(() => {
    return () => clearCardBatches();
  }, [clearCardBatches]);

  // Animate Inspector Drawer open/close ONLY when open state flips (never on prev/next)
  useEffect(() => {
    const wrap = drawerWrapRef.current;
    const backdrop = drawerBackdropRef.current;
    const panel = drawerPanelRef.current;
    if (!wrap || !backdrop || !panel) return;

    if (!drawerMountedRef.current) {
      drawerMountedRef.current = true;
      if (!isDrawerOpen) {
        gsap.set(backdrop, { autoAlpha: 0 });
        gsap.set(panel, { xPercent: 100 });
        gsap.set(wrap, { autoAlpha: 0, pointerEvents: "none" });
        return;
      }
    }

    document.body.style.overflow = isDrawerOpen ? "hidden" : "";
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (isDrawerOpen) {
      gsap.set(wrap, { autoAlpha: 1, pointerEvents: "auto" });
      if (reduceMotion) {
        gsap.set(backdrop, { autoAlpha: 1 });
        gsap.set(panel, { xPercent: 0 });
      } else {
        gsap.to(backdrop, {
          autoAlpha: 1,
          duration: 0.32,
          ease: "power2.out",
          overwrite: "auto",
        });
        gsap.to(panel, {
          xPercent: 0,
          duration: 0.48,
          ease: "power4.out",
          force3D: true,
          overwrite: "auto",
        });
      }
    } else if (reduceMotion) {
      gsap.set(backdrop, { autoAlpha: 0 });
      gsap.set(panel, { xPercent: 100 });
      gsap.set(wrap, { autoAlpha: 0, pointerEvents: "none" });
    } else {
      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(wrap, { autoAlpha: 0, pointerEvents: "none" });
        },
      });
      tl.to(panel, {
        xPercent: 100,
        duration: 0.28,
        ease: "power3.inOut",
        force3D: true,
        overwrite: "auto",
      }).to(
        backdrop,
        {
          autoAlpha: 0,
          duration: 0.24,
          ease: "power2.in",
          overwrite: "auto",
        },
        "<"
      );
    }
  }, [isDrawerOpen]);

  // Ensure body scroll lock & drawer tweens are cleaned up on unmount
  useEffect(() => {
    const panel = drawerPanelRef.current;
    const backdrop = drawerBackdropRef.current;
    return () => {
      document.body.style.overflow = "";
      if (panel) gsap.killTweensOf(panel);
      if (backdrop) gsap.killTweensOf(backdrop);
    };
  }, []);

  // Smooth directional swap when stepping left/right inside the open drawer
  useGSAP(
    () => {
      const glyph = inspectorGlyphRef.current;
      const title = inspectorTitleRef.current;
      const dir = stepDirectionRef.current;
      if (!selectedIcon || dir === 0) return;
      stepDirectionRef.current = 0;

      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduceMotion) return;

      if (glyph) {
        gsap.fromTo(
          glyph,
          { autoAlpha: 0, x: dir * 28, scale: 0.94 },
          {
            autoAlpha: 1,
            x: 0,
            scale: 1,
            duration: 0.28,
            ease: "power3.out",
            overwrite: "auto",
            clearProps: "transform",
          }
        );
      }
      if (title) {
        gsap.fromTo(
          title,
          { autoAlpha: 0, y: 4 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.22,
            ease: "power2.out",
            overwrite: "auto",
            clearProps: "transform",
          }
        );
      }
    },
    { dependencies: [selectedIcon?.iconName], scope: rootRef }
  );

  // Apple Dynamic Island-style toast with self-drawing checkmark
  useEffect(() => {
    const el = toastRef.current;
    const check = toastIconRef.current;
    if (!el) return;

    toastTlRef.current?.kill();
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (toast.id === 0) return;

    if (toast.visible) {
      if (reduceMotion) {
        gsap.set(el, { autoAlpha: 1, y: 0, scale: 1 });
        if (check) gsap.set(check, { strokeDashoffset: 0 });
        return;
      }

      const tl = gsap.timeline();
      if (check) {
        const len = check.getTotalLength ? check.getTotalLength() : 20;
        gsap.set(check, { strokeDasharray: len, strokeDashoffset: len });
      }
      tl.fromTo(
        el,
        { autoAlpha: 0, y: 20, scale: 0.86 },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: 0.42,
          ease: "back.out(1.45)",
          force3D: true,
          overwrite: "auto",
        }
      );
      if (check) {
        tl.to(
          check,
          {
            strokeDashoffset: 0,
            duration: 0.28,
            ease: "power2.out",
          },
          "-=0.22"
        );
      }
      toastTlRef.current = tl;
    } else if (reduceMotion) {
      gsap.set(el, { autoAlpha: 0, y: 0, scale: 1 });
    } else {
      toastTlRef.current = gsap.timeline().to(el, {
        autoAlpha: 0,
        y: 12,
        scale: 0.92,
        duration: 0.22,
        ease: "power3.in",
        force3D: true,
        overwrite: "auto",
      });
    }

    return () => {
      toastTlRef.current?.kill();
    };
  }, [toast]);

  const copyText = useCallback(
    async (text: string, label: string, cardId?: string) => {
      try {
        await navigator.clipboard.writeText(text);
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
      } catch (err) {
        console.error(err);
        showToast("Clipboard unavailable", true);
      }
    },
    [showToast]
  );

  const downloadSvg = useCallback(
    (icon: SymbolIcon) => {
      const svg = toSvg(icon, inspectorSize, inspectorColor);
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${icon.sourceName}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${icon.sourceName}.svg`);
    },
    [inspectorSize, inspectorColor, showToast]
  );

  const selectCategory = (item: string, btn: HTMLButtonElement | null) => {
    setCategory(item);
    btn?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  };

  const handleFilterChange = (next: Filters) => {
    setSelectedOption(next);
    setCurrentPage(1);
  };

  const activeHero = heroIcon;
  const inspectorJsx = selectedIcon
    ? toJsx(selectedIcon, inspectorSize, "currentColor")
    : "";

  return (
    <div ref={rootRef} className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      {/* Top navigation */}
      <header className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pt-7 pb-4 flex items-center justify-between gap-4">
        <a
          href="/"
          className="flex items-center gap-2.5 group shrink-0"
          aria-label="SF Symbols home"
        >
          <img
            src="/images/SF-Symbols.png"
            alt=""
            className="w-8 h-8 rounded-lg transition-transform duration-300 group-hover:scale-105"
          />
          <span className="text-lg font-bold tracking-[-0.025em] whitespace-nowrap">
            SF Symbols 2.0
          </span>
        </a>

        <nav className="flex items-center gap-2 shrink-0">
          <a
            href="https://github.com/sina-sparkn/SF-Symbols-Icons"
            target="_blank"
            rel="noopener noreferrer"
            className="group whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[var(--ink)] text-white hover:bg-[var(--accent)] transition-colors"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:fill-[var(--mint)] group-hover:stroke-[var(--mint)]"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            <span>
              <span className="hidden sm:inline">Star on </span>GitHub
            </span>
          </a>
        </nav>
      </header>

      {/* Optical Foundry Hero */}
      <section className="hero-section w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pt-6 pb-10 md:pt-12 md:pb-14 lg:pt-16 lg:pb-20 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-center">
        <div className="md:col-span-7 flex flex-col items-start">
          <div className="overflow-hidden pb-3 pr-3">
            <h1 className="hero-line text-[clamp(2.5rem,6.2vw,5.6rem)] font-bold tracking-[-0.04em] leading-[1.08] text-[var(--ink)]">
              SF Symbols 2.0
            </h1>
          </div>
          <div className="overflow-hidden pb-2">
            <p className="hero-line text-sm sm:text-base font-medium tracking-[-0.01em] leading-relaxed text-[rgba(11,26,23,0.52)] mt-1 max-w-[52ch]">
              7,500+ icons across {Categories.length} categories, ready as React
              JSX or SVG.
            </p>
          </div>
          <div className="hero-fade flex flex-wrap items-center gap-3 mt-6 md:mt-7">
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById("library")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-semibold hover:bg-[var(--accent-hover)] transition-colors"
            >
              Browse symbols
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
                className="transition-transform duration-200 group-hover:translate-y-0.5"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <polyline points="18 13 12 19 6 13" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeHero) {
                  openInspector(activeHero, "hero");
                }
              }}
              className="px-5 py-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] text-sm font-medium hover:border-[var(--ink)] transition-colors"
            >
              Open inspector
            </button>
          </div>
        </div>

        {/* Interactive Optical Specimen Plate */}
        <div className="md:col-span-5 specimen-perspective specimen-parallax flex justify-center md:justify-end">
          <div
            ref={specimenCardRef}
            onPointerEnter={() => setIsHeroHovered(true)}
            onPointerLeave={() => setIsHeroHovered(false)}
            onClick={() => {
              void cycleHeroRandom();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                void cycleHeroRandom();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={
              activeHero
                ? `Preview next specimen glyph (showing ${activeHero.sourceName})`
                : "Optical glyph specimen preview"
            }
            className="specimen-stage drafting-canvas relative w-full max-w-[390px] rounded-2xl border border-[var(--line)] shadow-[0_24px_60px_-32px_rgba(11,26,23,0.22)] overflow-hidden cursor-pointer select-none flex flex-col"
          >
            {/* Framed glyph area with corner registration marks */}
            <div className="relative flex-1 min-h-[210px] sm:min-h-[240px] flex items-center justify-center">
              {/* Registration corner marks cleanly framing glyph canvas */}
              <span className="pointer-events-none absolute top-3.5 left-3.5 w-3 h-3 border-t border-l border-[var(--line-strong)]" />
              <span className="pointer-events-none absolute top-3.5 right-3.5 w-3 h-3 border-t border-r border-[var(--line-strong)]" />
              <span className="pointer-events-none absolute bottom-3.5 left-3.5 w-3 h-3 border-b border-l border-[var(--line-strong)]" />
              <span className="pointer-events-none absolute bottom-3.5 right-3.5 w-3 h-3 border-b border-r border-[var(--line-strong)]" />

              {/* Outer layer handles cursor parallax; inner layer handles silky swap */}
              <div
                ref={specimenGlyphRef}
                style={{ color: inspectorColor }}
                className="relative z-10 flex items-center justify-center transition-colors duration-200 will-change-transform"
              >
                <div
                  ref={specimenSwapRef}
                  className="flex items-center justify-center will-change-transform"
                >
                  {activeHero ? (
                    <GlyphSvg icon={activeHero} size={108} />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-[var(--paper)] animate-pulse" />
                  )}
                </div>
              </div>
            </div>

            <div className="relative z-10 border-t border-[var(--line)] bg-[rgba(255,255,255,0.92)] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span
                ref={specimenLabelRef}
                className="font-mono-code text-[var(--ink)] truncate will-change-transform origin-left"
              >
                {activeHero?.sourceName ?? "loading"}
              </span>
              <span className="text-[var(--muted)] shrink-0">
                Click to cycle
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Category Rail */}
      <section
        id="library"
        className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pb-3"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Categories
            <span className="ml-2 font-normal text-[var(--muted)]">
              {Categories.length}
            </span>
          </h2>
        </div>

        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[var(--paper)] to-transparent z-10" />
          <div
            ref={categoryBarRef}
            className="category-scroll flex items-center gap-1.5 overflow-x-auto pb-2"
          >
            {Categories.map((item) => {
              const isActive = category === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={isActive}
                  onClick={(e) => selectCategory(item, e.currentTarget)}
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

      {/* Sticky Frosted Workbench Toolbar */}
      <div className="workbench-toolbar sticky top-0 z-30 border-y border-[var(--line)] bg-[rgba(246,247,249,0.86)] backdrop-blur-xl">
        <div className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 py-3 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-4">
          {/* Search */}
          <div className="relative flex-1 flex items-center bg-[var(--surface)] border border-[var(--line)] rounded-xl focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[rgba(10,127,104,0.18)] transition-all">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ml-3.5 text-[var(--muted)] shrink-0"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.2" y2="16.2" />
            </svg>
            <input
              ref={searchInputRef}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && searchQuery) {
                  setSearchQuery("");
                  setCurrentPage(1);
                }
              }}
              value={searchQuery}
              type="search"
              name="search"
              placeholder={
                searchScope === "all"
                  ? "Search all 7,500+ symbols (try email, trash, arrow right)"
                  : `Search ${category}`
              }
              aria-label="Search symbols"
              className="w-full bg-transparent px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
            />
            {searchQuery ? (
              <div className="flex items-center gap-1 mr-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSearchScope((s) => (s === "all" ? "category" : "all"));
                    setCurrentPage(1);
                  }}
                  title="Toggle search scope"
                  className="hidden sm:inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium border border-[var(--line)] bg-[var(--paper)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--line-strong)] transition-colors capitalize"
                >
                  {searchScope === "all" ? "All" : category}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="px-2 py-0.5 rounded-md text-xs text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--paper)] transition-colors"
                >
                  Clear
                </button>
              </div>
            ) : (
              <kbd className="hidden sm:inline-flex mr-3 px-1.5 py-0.5 rounded border border-[var(--line)] bg-[var(--paper)] text-[11px] font-mono-code text-[var(--muted)]">
                /
              </kbd>
            )}
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-3">
            {/* Segmented filter with GSAP sliding pill */}
            <div
              ref={segmentTrackRef}
              role="group"
              aria-label="Symbol style filter"
              className="relative inline-flex items-center p-1 rounded-xl bg-[var(--surface)] border border-[var(--line)] shrink-0"
            >
              <div
                ref={segmentPillRef}
                aria-hidden="true"
                className="absolute top-1 bottom-1 left-0 rounded-lg bg-[var(--ink)] pointer-events-none"
              />
              {(["All", "Outline", "Filled"] as Filters[]).map((option) => {
                const active = selectedOption === option;
                return (
                  <button
                    key={option}
                    ref={(el) => {
                      segmentRefs.current[option] = el;
                    }}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleFilterChange(option)}
                    className={`relative z-10 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? "text-white"
                        : "text-[var(--muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              {/* Live optical preview size */}
              <label className="hidden sm:flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--muted)]">
                <span>Size</span>
                <input
                  type="range"
                  min={24}
                  max={72}
                  step={2}
                  value={previewSize}
                  onChange={(e) => setPreviewSize(Number(e.target.value))}
                  className="optical-slider w-20"
                />
                <span className="font-mono-code text-[var(--ink)] w-6 text-right tabular-nums">
                  {previewSize}
                </span>
              </label>

              {/* Count */}
              <div className="text-xs font-medium text-[var(--muted)] whitespace-nowrap text-right tabular-nums">
                {loading
                  ? "Loading"
                  : `${filteredNames.length.toLocaleString()} symbols`}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Specimen Grid */}
      <main className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pt-8 pb-20">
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
          <div className="drafting-canvas relative rounded-3xl border border-[var(--line)] px-6 py-16 sm:py-20 text-center flex flex-col items-center overflow-hidden">
            <span className="pointer-events-none absolute top-4 left-4 w-3.5 h-3.5 border-t border-l border-[var(--line-strong)]" />
            <span className="pointer-events-none absolute top-4 right-4 w-3.5 h-3.5 border-t border-r border-[var(--line-strong)]" />
            <span className="pointer-events-none absolute bottom-4 left-4 w-3.5 h-3.5 border-b border-l border-[var(--line-strong)]" />
            <span className="pointer-events-none absolute bottom-4 right-4 w-3.5 h-3.5 border-b border-r border-[var(--line-strong)]" />

            <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mb-5 shadow-[0_8px_24px_-12px_rgba(10,127,104,0.35)]">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="20" y1="20" x2="16.2" y2="16.2" />
                <line x1="8.5" y1="8.5" x2="13.5" y2="13.5" />
                <line x1="13.5" y1="8.5" x2="8.5" y2="13.5" />
              </svg>
            </div>

            <p className="text-lg sm:text-xl font-bold tracking-[-0.025em] text-[var(--ink)] max-w-[34ch] break-words">
              {searchQuery.trim()
                ? searchScope === "all"
                  ? `No symbols for "${searchQuery.trim()}"`
                  : `No symbols for "${searchQuery.trim()}" in ${category}`
                : `No ${selectedOption.toLowerCase()} symbols in ${category}`}
            </p>
            <p className="mt-1.5 text-sm text-[rgba(11,26,23,0.55)] max-w-[40ch]">
              Try a simpler keyword or jump into one of these popular searches.
            </p>

            {searchQuery.trim() && (
              <div className="flex flex-wrap justify-center gap-1.5 mt-5 max-w-md">
                {SUGGESTED_SEARCHES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearchScope("all");
                      setSearchQuery(term);
                      setCurrentPage(1);
                    }}
                    className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap justify-center items-center gap-2.5 mt-6">
              {searchQuery.trim() && searchScope === "category" && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchScope("all");
                    setCurrentPage(1);
                  }}
                  className="px-4 py-2 rounded-full bg-[var(--accent)] text-white text-sm font-semibold hover:bg-[var(--accent-hover)] transition-colors"
                >
                  Search all symbols
                </button>
              )}
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                    searchInputRef.current?.focus();
                  }}
                  className="px-4 py-2 rounded-full bg-[var(--ink)] text-white text-sm font-semibold hover:bg-[var(--accent)] transition-colors"
                >
                  Clear search
                </button>
              )}
              {selectedOption !== "All" && (
                <button
                  type="button"
                  onClick={() => handleFilterChange("All")}
                  className="px-4 py-2 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] text-sm font-medium hover:border-[var(--ink)] transition-colors"
                >
                  Show all styles
                </button>
              )}
            </div>
          </div>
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
              : visibleIcons.map((icon) => {
                  const isCopied = copiedCard === icon.iconName;
                  return (
                    <article
                      key={icon.iconName}
                      className="symbol-card group relative rounded-2xl aspect-[1/1.02] flex flex-col overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => openInspector(icon, "grid")}
                        aria-label={`Inspect ${icon.sourceName}`}
                        className="flex-1 w-full flex flex-col items-center justify-between p-4 pb-3 focus:outline-none text-center"
                      >
                        <div
                          style={{ color: inspectorColor }}
                          className="flex-1 w-full min-h-0 flex items-center justify-center px-2 transition-colors duration-200"
                        >
                          <div className="symbol-glyph max-w-full max-h-full flex items-center justify-center">
                            <GlyphSvg icon={icon} size={previewSize} />
                          </div>
                        </div>
                        <span className="font-mono-code text-[11px] leading-snug text-[var(--muted)] w-full truncate">
                          {icon.sourceName}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-copied={isCopied ? "true" : "false"}
                        onClick={(e) => {
                          e.stopPropagation();
                          copyText(
                            toJsx(icon, 24, "currentColor"),
                            "Copied JSX",
                            icon.iconName
                          );
                        }}
                        className={`quick-copy absolute inset-x-2.5 bottom-2.5 h-9 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold active:scale-[0.97] ${
                          isCopied
                            ? "bg-[var(--mint)] text-[#062922] shadow-[0_6px_16px_-6px_rgba(48,232,192,0.7)]"
                            : "bg-[var(--ink)] text-white hover:bg-[var(--accent)] shadow-[0_8px_20px_-10px_rgba(11,26,23,0.45)]"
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
                    </article>
                  );
                })}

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

      {/* Footer */}
      <footer className="border-t border-[var(--line)] bg-[var(--surface)]">
        <div className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[var(--muted)]">
          <a
            href="https://github.com/sina-sparkn"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2.5 hover:text-[var(--ink)] transition-colors"
          >
            <img
              src="/images/rounded-logo.svg"
              alt=""
              className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90"
            />
            <span>Built by Sina Zare</span>
          </a>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs pr-16">
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--ink)] underline underline-offset-4 decoration-[var(--line-strong)] transition-colors"
            >
              CC BY 4.0 credit
            </a>
            <a
              href="https://www.apple.com/legal/sla/docs/xcode.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--ink)] underline underline-offset-4 decoration-[var(--line-strong)] transition-colors"
            >
              Apple SF Symbols license
            </a>
          </div>
        </div>
      </footer>

      {/* Inspector Drawer */}
      <div
        ref={drawerWrapRef}
        className="fixed inset-0 z-50 invisible pointer-events-none"
        role="dialog"
        aria-modal="true"
        aria-label={
          selectedIcon ? `Inspect ${selectedIcon.sourceName}` : "Symbol inspector"
        }
      >
        <div
          ref={drawerBackdropRef}
          onClick={() => setSelectedIcon(null)}
          className="absolute inset-0 bg-[rgba(11,26,23,0.28)] backdrop-blur-[2px]"
        />

        <aside
          ref={drawerPanelRef}
          className="will-change-transform absolute inset-y-0 right-0 w-full max-w-[460px] bg-[var(--surface)] border-l border-[var(--line)] shadow-[-24px_0_64px_-24px_rgba(11,26,23,0.22)] flex flex-col overflow-hidden"
        >
          {selectedIcon && (
            <>
              <div className="shrink-0 bg-[var(--surface)] px-6 py-5 border-b border-[var(--line)] flex items-center justify-between gap-3 z-10">
                <button
                  ref={inspectorTitleRef}
                  type="button"
                  onClick={() => copyText(selectedIcon.sourceName, "Copied name")}
                  className="font-mono-code text-sm font-semibold text-[var(--ink)] hover:text-[var(--accent)] truncate transition-colors text-left"
                  title="Copy symbol name"
                >
                  {selectedIcon.sourceName}
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  {inspectorSource === "grid" && (
                    <>
                      {inspectorIdx !== -1 && inspectorList.length > 1 && (
                        <span className="font-mono-code text-[11px] text-[var(--muted)] mr-1 tabular-nums">
                          {inspectorIdx + 1}/{inspectorList.length}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={inspectorList.length < 2}
                        onClick={() => stepInspector(-1)}
                        aria-label="Previous symbol"
                        title="Previous symbol (←)"
                        className="w-8 h-8 rounded-lg border border-[var(--line)] flex items-center justify-center text-[var(--ink)] disabled:opacity-35 hover:bg-[var(--paper)] hover:border-[var(--line-strong)] active:scale-95 transition-all"
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="15 18 9 12 15 6" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        disabled={inspectorList.length < 2}
                        onClick={() => stepInspector(1)}
                        aria-label="Next symbol"
                        title="Next symbol (→)"
                        className="w-8 h-8 rounded-lg border border-[var(--line)] flex items-center justify-center text-[var(--ink)] disabled:opacity-35 hover:bg-[var(--paper)] hover:border-[var(--line-strong)] active:scale-95 transition-all"
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedIcon(null)}
                    aria-label="Close inspector"
                    title="Close (Esc)"
                    className={`w-8 h-8 rounded-lg border border-[var(--line)] flex items-center justify-center text-[var(--ink)] hover:bg-[var(--paper)] hover:border-[var(--line-strong)] active:scale-95 transition-all ${
                      inspectorSource === "grid" ? "ml-1" : ""
                    }`}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="p-6 flex flex-col gap-6 flex-1 overflow-y-auto">
                {/* Large preview stage */}
                <div
                  className={`relative h-56 rounded-2xl border border-[var(--line)] flex items-center justify-center overflow-hidden ${
                    showGuides ? "drafting-canvas" : "bg-[var(--paper)]"
                  }`}
                >
                  <div
                    ref={inspectorGlyphRef}
                    className="relative z-10 flex items-center justify-center"
                  >
                    <GlyphSvg
                      icon={selectedIcon}
                      size={inspectorSize}
                      color={inspectorColor}
                      className="transition-colors duration-200"
                    />
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-[var(--muted)]">
                      Size
                    </span>
                    <div className="flex items-center gap-3 flex-1 max-w-[260px]">
                      <input
                        type="range"
                        min={24}
                        max={140}
                        step={2}
                        value={inspectorSize}
                        onChange={(e) => setInspectorSize(Number(e.target.value))}
                        className="optical-slider flex-1"
                      />
                      <span className="font-mono-code text-xs text-[var(--ink)] w-10 text-right tabular-nums">
                        {inspectorSize}px
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-[var(--muted)]">
                      Tint
                    </span>
                    <div className="flex items-center gap-2">
                      {INSPECTOR_SWATCHES.map((swatch) => {
                        const active =
                          inspectorColor.toUpperCase() ===
                          swatch.value.toUpperCase();
                        return (
                          <button
                            key={swatch.value}
                            type="button"
                            aria-label={`Tint ${swatch.label}`}
                            aria-pressed={active}
                            onClick={() => setInspectorColor(swatch.value)}
                            className={`w-6 h-6 rounded-full border-2 transition-transform ${
                              active
                                ? "scale-110 border-[var(--accent)] ring-2 ring-[rgba(10,127,104,0.28)]"
                                : "border-white shadow-sm hover:scale-105"
                            }`}
                            style={{ backgroundColor: swatch.value }}
                          />
                        );
                      })}
                      <ColorPickerPopover
                        color={inspectorColor}
                        isCustomActive={
                          !INSPECTOR_SWATCHES.some(
                            (s) =>
                              s.value.toUpperCase() ===
                              inspectorColor.toUpperCase()
                          )
                        }
                        onChange={(hex) => setInspectorColor(hex)}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span
                      id="optical-guides-label"
                      className="text-xs font-medium text-[var(--muted)]"
                    >
                      Optical guides
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showGuides}
                      aria-labelledby="optical-guides-label"
                      onClick={toggleGuides}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ${
                        showGuides
                          ? "bg-[var(--accent)]"
                          : "bg-[var(--line-strong)]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          showGuides ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(inspectorJsx, "Copied JSX")}
                    className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold hover:bg-[var(--accent-hover)] transition-colors"
                  >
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
                      className="shrink-0"
                    >
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    Copy JSX
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        toSvg(selectedIcon, inspectorSize, inspectorColor),
                        "Copied SVG"
                      )
                    }
                    className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] text-xs font-semibold hover:border-[var(--ink)] transition-colors"
                  >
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
                      className="shrink-0"
                    >
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    Copy SVG
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSvg(selectedIcon)}
                    className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] text-xs font-semibold hover:border-[var(--ink)] transition-colors"
                  >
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
                      className="shrink-0"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Save SVG
                  </button>
                </div>

                {/* Code preview */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-[var(--muted)]">
                    React JSX
                  </span>
                  <pre className="code-scroll font-mono-code text-[11px] leading-relaxed p-4 rounded-xl bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] overflow-x-auto max-h-56">
                    <code>{inspectorJsx}</code>
                  </pre>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Scroll-progress back-to-top button */}
      <button
        ref={backToTopRef}
        type="button"
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="group fixed bottom-5 right-5 z-40 w-12 h-12 rounded-full bg-[var(--surface)] border border-[var(--line)] shadow-[0_10px_28px_-12px_rgba(11,26,23,0.28)] flex items-center justify-center text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
      >
        <svg
          width="48"
          height="48"
          viewBox="0 0 48 48"
          className="absolute inset-0 -rotate-90 pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="24"
            cy="24"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--line)"
            strokeWidth="2"
          />
          <circle
            ref={progressCircleRef}
            cx="24"
            cy="24"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--mint)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="transition-transform duration-200 group-hover:-translate-y-0.5"
        >
          <line x1="12" y1="19" x2="12" y2="5" />
          <polyline points="6 11 12 5 18 11" />
        </svg>
      </button>

      {/* Apple-style Dynamic Island confirmation pill */}
      <div className="fixed inset-x-0 bottom-6 z-[60] flex justify-center pointer-events-none px-4">
        <div
          ref={toastRef}
          role="status"
          aria-live="polite"
          className={`will-change-transform inline-flex items-center gap-2 pl-2 pr-3.5 py-2 rounded-full text-xs font-semibold tracking-[-0.01em] backdrop-blur-xl border shadow-[0_20px_50px_-16px_rgba(11,26,23,0.42),0_0_0_1px_rgba(255,255,255,0.06)_inset] invisible pointer-events-none ${
            toast.isError
              ? "bg-[rgba(159,18,57,0.92)] border-[rgba(255,255,255,0.16)] text-white"
              : "bg-[rgba(11,26,23,0.92)] border-[rgba(255,255,255,0.12)] text-white"
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
              toast.isError ? "bg-white text-[#9F1239]" : "bg-[var(--mint)] text-[#062922]"
            }`}
          >
            {toast.isError ? (
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            ) : (
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path ref={toastIconRef} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </span>
          <span className="whitespace-nowrap">{toast.message}</span>
        </div>
      </div>
    </div>
  );
}

export default App;
