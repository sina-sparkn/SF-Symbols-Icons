import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  INSPECTOR_SWATCHES,
  PREVIEW_MULTI_SIZES,
  formatCategoryLabel,
} from "@/constants/symbols";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { findRelatedSymbols } from "@/lib/search/searchEngine";
import { loadIcons } from "@/services/symbolRepository";
import { toJsx, toSvg } from "@/services/export";
import type { SymbolCollection } from "@/store/library";
import type { InspectorSurface, SymbolIcon } from "@/types/symbol";
import { GlyphSvg } from "@/components/symbol-card/GlyphSvg";
import { ColorPickerPopover } from "@/components/ui/ColorPickerPopover";

gsap.registerPlugin(useGSAP);

type InspectorDrawerProps = {
  selectedIcon: SymbolIcon | null;
  inspectorSource: "hero" | "grid";
  inspectorIdx: number;
  inspectorCount: number;
  stepDirection: -1 | 0 | 1;
  allSymbolNames: string[];
  inspectorSize: number;
  inspectorColor: string;
  inspectorSurface: InspectorSurface;
  showGuides: boolean;
  isFavorite: boolean;
  collections: SymbolCollection[];
  backgroundRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  onStep: (delta: -1 | 1) => void;
  onSelectSymbol: (icon: SymbolIcon) => void;
  onSizeChange: (size: number) => void;
  onColorChange: (color: string) => void;
  onSurfaceChange: (surface: InspectorSurface) => void;
  onToggleGuides: () => void;
  onToggleFavorite: (iconName: string) => void;
  onToggleInCollection: (collectionId: string, iconName: string) => void;
  onCopy: (text: string, label: string) => void;
};

export function InspectorDrawer({
  selectedIcon,
  inspectorSource,
  inspectorIdx,
  inspectorCount,
  stepDirection,
  allSymbolNames,
  inspectorSize,
  inspectorColor,
  inspectorSurface,
  showGuides,
  isFavorite,
  collections,
  backgroundRef,
  onClose,
  onStep,
  onSelectSymbol,
  onSizeChange,
  onColorChange,
  onSurfaceChange,
  onToggleGuides,
  onToggleFavorite,
  onToggleInCollection,
  onCopy,
}: InspectorDrawerProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const glyphRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const isOpenRef = useRef(false);
  const drawerTlRef = useRef<gsap.core.Timeline | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; locked: "x" | "y" | null } | null>(null);

  const [relatedIcons, setRelatedIcons] = useState<SymbolIcon[]>([]);

  const isOpen = Boolean(selectedIcon);
  const canSwipe = inspectorSource === "grid" && inspectorCount >= 2;
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;
  useFocusTrap(panelRef, backgroundRef, isOpen);

  // Native touch swipe navigation (passive: false on touchmove prevents mobile browser hijacking/cancellation)
  useEffect(() => {
    const el = scrollBodyRef.current;
    if (!el || !isOpen || !canSwipe) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'input, select, textarea, pre, a, [role="slider"], [role="application"], [aria-label="Custom color picker"]'
        )
      ) {
        swipeStartRef.current = null;
        return;
      }
      const t = e.touches[0];
      swipeStartRef.current = { x: t.clientX, y: t.clientY, locked: null };
    };

    const onTouchMove = (e: TouchEvent) => {
      const start = swipeStartRef.current;
      if (!start || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;

      if (!start.locked && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
        start.locked = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
      }

      if (start.locked === "x") {
        e.preventDefault();
        if (glyphRef.current) {
          const reduceMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
          ).matches;
          if (!reduceMotion) {
            const clamped = Math.max(-72, Math.min(72, dx * 0.45));
            gsap.set(glyphRef.current, { x: clamped });
          }
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      const start = swipeStartRef.current;
      swipeStartRef.current = null;
      if (!start) return;

      const t = e.changedTouches[0];
      const dx = t ? t.clientX - start.x : 0;
      const dy = t ? t.clientY - start.y : 0;
      const isHorizontalSwipe =
        Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.25;

      if (isHorizontalSwipe) {
        onStepRef.current(dx < 0 ? 1 : -1);
      } else if (glyphRef.current) {
        const reduceMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;
        if (reduceMotion) {
          gsap.set(glyphRef.current, { x: 0 });
        } else {
          gsap.to(glyphRef.current, {
            x: 0,
            duration: 0.24,
            ease: "power3.out",
            overwrite: "auto",
          });
        }
      }
    };

    const onTouchCancel = () => {
      swipeStartRef.current = null;
      if (glyphRef.current) {
        gsap.to(glyphRef.current, { x: 0, duration: 0.2, ease: "power2.out" });
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchCancel, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchCancel);
    };
  }, [isOpen, canSwipe]);

  // Animate drawer open/close ONLY when open state flips (StrictMode & rapid-toggle safe)
  useEffect(() => {
    const wrap = wrapRef.current;
    const backdrop = backdropRef.current;
    const panel = panelRef.current;
    if (!wrap || !backdrop || !panel) return;

    isOpenRef.current = isOpen;
    drawerTlRef.current?.kill();
    drawerTlRef.current = null;
    gsap.killTweensOf([wrap, backdrop, panel]);

    // Never fire a close animation on initial mount or React StrictMode double-mount
    if (!isOpen && !wasOpenRef.current) {
      document.body.style.overflow = "";
      gsap.set(backdrop, { autoAlpha: 0 });
      gsap.set(panel, { xPercent: 100 });
      gsap.set(wrap, { autoAlpha: 0, pointerEvents: "none" });
      return;
    }

    wasOpenRef.current = isOpen;
    document.body.style.overflow = isOpen ? "hidden" : "";
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (isOpen) {
      gsap.set(wrap, { autoAlpha: 1, pointerEvents: "auto" });
      if (reduceMotion) {
        gsap.set(backdrop, { autoAlpha: 1 });
        gsap.set(panel, { xPercent: 0 });
      } else {
        const tl = gsap.timeline();
        tl.to(backdrop, {
          autoAlpha: 1,
          duration: 0.32,
          ease: "power2.out",
        }).to(
          panel,
          {
            xPercent: 0,
            duration: 0.48,
            ease: "power4.out",
            force3D: true,
          },
          "<"
        );
        drawerTlRef.current = tl;
      }
    } else if (reduceMotion) {
      gsap.set(backdrop, { autoAlpha: 0 });
      gsap.set(panel, { xPercent: 100 });
      gsap.set(wrap, { autoAlpha: 0, pointerEvents: "none" });
    } else {
      const tl = gsap.timeline({
        onComplete: () => {
          if (!isOpenRef.current) {
            gsap.set(wrap, { autoAlpha: 0, pointerEvents: "none" });
          }
        },
      });
      tl.to(panel, {
        xPercent: 100,
        duration: 0.28,
        ease: "power3.inOut",
        force3D: true,
      }).to(
        backdrop,
        {
          autoAlpha: 0,
          duration: 0.24,
          ease: "power2.in",
        },
        "<"
      );
      drawerTlRef.current = tl;
    }
  }, [isOpen]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    return () => {
      drawerTlRef.current?.kill();
      drawerTlRef.current = null;
      document.body.style.overflow = "";
      if (wrap) gsap.killTweensOf(wrap);
      if (panel) gsap.killTweensOf(panel);
      if (backdrop) gsap.killTweensOf(backdrop);
    };
  }, []);

  // Directional swap when stepping prev/next inside open drawer
  useGSAP(
    () => {
      if (!selectedIcon || stepDirection === 0) return;
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduceMotion) return;

      if (glyphRef.current) {
        gsap.fromTo(
          glyphRef.current,
          { autoAlpha: 0, x: stepDirection * 28, scale: 0.94 },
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
      if (titleRef.current) {
        gsap.fromTo(
          titleRef.current,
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
    { dependencies: [selectedIcon?.iconName, stepDirection], scope: wrapRef }
  );

  // Load real upstream variants & same-family related symbols
  const relatedNames = useMemo(() => {
    if (!selectedIcon || allSymbolNames.length === 0) return [];
    return findRelatedSymbols(selectedIcon, allSymbolNames, 10);
  }, [selectedIcon, allSymbolNames]);

  useEffect(() => {
    let active = true;
    if (relatedNames.length === 0) {
      setRelatedIcons([]);
      return;
    }
    loadIcons(relatedNames)
      .then((icons) => {
        if (active) setRelatedIcons(icons);
      })
      .catch(() => {
        if (active) setRelatedIcons([]);
      });
    return () => {
      active = false;
    };
  }, [relatedNames]);

  // Use crisp light ink on dark preview surfaces when default dark ink is active
  const previewInkColor =
    inspectorSurface === "dark" && inspectorColor.toUpperCase() === "#0B1A17"
      ? "#EBF4F2"
      : inspectorSurface === "light" && inspectorColor.toUpperCase() === "#EBF4F2"
        ? "#0B1A17"
        : inspectorColor;

  const inspectorJsx = selectedIcon
    ? toJsx(selectedIcon, {
        size: inspectorSize,
        color: "currentColor",
      })
    : "";

  const shareUrl = selectedIcon
    ? `${window.location.origin}/symbol/${encodeURIComponent(selectedIcon.sourceName)}`
    : "";

  const previewSurfaceClass =
    inspectorSurface === "dark"
      ? showGuides
        ? "drafting-canvas-dark border-[#213832]"
        : "bg-[#0B1513] border-[#213832]"
      : showGuides
        ? "drafting-canvas-light border-[var(--line)]"
        : "bg-[#FFFFFF] border-[var(--line)]";

  return (
    <div
      ref={wrapRef}
      className="fixed inset-0 z-50 invisible pointer-events-none"
      role="dialog"
      aria-modal="true"
      aria-label={
        selectedIcon ? `Inspect ${selectedIcon.sourceName}` : "Symbol inspector"
      }
    >
      <div
        ref={backdropRef}
        onClick={onClose}
        className="absolute inset-0 bg-[var(--backdrop)] backdrop-blur-[2px]"
      />

      <aside
        ref={panelRef}
        className="will-change-transform absolute inset-y-0 right-0 w-full max-w-[520px] bg-[var(--surface)] border-l border-[var(--line)] shadow-[-24px_0_64px_-24px_rgba(0,0,0,0.3)] flex flex-col overflow-hidden"
      >
        {selectedIcon && (
          <>
            {/* Pinned header */}
            <div className="shrink-0 bg-[var(--surface)] px-6 sm:px-7 py-5 border-b border-[var(--line)] flex items-center justify-between gap-3 z-10">
              <button
                ref={titleRef}
                type="button"
                onClick={() => onCopy(selectedIcon.sourceName, "Copied name")}
                className="font-mono-code text-sm font-semibold text-[var(--ink)] hover:text-[var(--accent)] truncate transition-colors text-left"
                title="Copy symbol name"
              >
                {selectedIcon.sourceName}
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(selectedIcon.iconName)}
                  aria-pressed={isFavorite}
                  aria-label={
                    isFavorite ? "Remove from favorites" : "Save to favorites"
                  }
                  title={isFavorite ? "Saved" : "Favorite"}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                    isFavorite
                      ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                      : "border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--paper)]"
                  }`}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill={isFavorite ? "currentColor" : "none"}
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => onCopy(shareUrl, "Copied link")}
                  aria-label="Copy shareable link"
                  title="Copy link"
                  className="w-8 h-8 rounded-lg border border-[var(--line)] flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--paper)] transition-colors"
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
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                </button>

                {inspectorSource === "grid" && (
                  <>
                    {inspectorIdx !== -1 && inspectorCount > 1 && (
                      <span className="hidden sm:inline font-mono-code text-[11px] text-[var(--muted)] mx-1 tabular-nums">
                        {inspectorIdx + 1}/{inspectorCount}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={inspectorCount < 2}
                      onClick={() => onStep(-1)}
                      aria-label="Previous symbol"
                      title="Previous symbol (←)"
                      className="hidden sm:flex w-8 h-8 rounded-lg border border-[var(--line)] items-center justify-center text-[var(--ink)] disabled:opacity-35 hover:bg-[var(--paper)] hover:border-[var(--line-strong)] active:scale-95 transition-all"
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
                      disabled={inspectorCount < 2}
                      onClick={() => onStep(1)}
                      aria-label="Next symbol"
                      title="Next symbol (→)"
                      className="hidden sm:flex w-8 h-8 rounded-lg border border-[var(--line)] items-center justify-center text-[var(--ink)] disabled:opacity-35 hover:bg-[var(--paper)] hover:border-[var(--line-strong)] active:scale-95 transition-all"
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
                  data-initial-focus
                  onClick={onClose}
                  aria-label="Close inspector"
                  title="Close (Esc)"
                  className="ml-0.5 w-8 h-8 rounded-lg border border-[var(--line)] flex items-center justify-center text-[var(--ink)] hover:bg-[var(--paper)] hover:border-[var(--line-strong)] active:scale-95 transition-all"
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

            <div
              ref={scrollBodyRef}
              className="p-6 sm:p-7 flex flex-col gap-7 flex-1 overflow-y-auto touch-pan-y"
            >
              {/* Preview stage */}
              <div
                className={`relative shrink-0 h-56 sm:h-60 rounded-2xl border flex items-center justify-center overflow-hidden transition-colors ${previewSurfaceClass}`}
              >
                <div
                  ref={glyphRef}
                  className="relative z-10 flex items-center justify-center will-change-transform"
                >
                  <GlyphSvg
                    icon={selectedIcon}
                    size={inspectorSize}
                    color={previewInkColor}
                    className="transition-colors duration-200"
                  />
                </div>
                {canSwipe && (
                  <span
                    aria-hidden="true"
                    className={`sm:hidden pointer-events-none absolute bottom-2.5 inset-x-0 text-center text-[10px] font-medium tracking-[0.01em] ${
                      inspectorSurface === "dark"
                        ? "text-[rgba(235,244,242,0.5)]"
                        : "text-[rgba(11,26,23,0.42)]"
                    }`}
                  >
                    Swipe left or right to browse
                  </span>
                )}
              </div>

              {/* Multi-size strip (static preview tiles) */}
              <div className="shrink-0 grid grid-cols-4 gap-2.5 select-none">
                {PREVIEW_MULTI_SIZES.map((sz) => (
                  <div
                    key={sz}
                    className="rounded-xl border border-[var(--line)] bg-[var(--paper)] py-3.5 px-2.5 flex flex-col items-center justify-between gap-2"
                  >
                    <div
                      className="h-10 flex items-center justify-center"
                      style={{ color: inspectorColor === "#0B1A17" ? "var(--ink)" : inspectorColor }}
                    >
                      <GlyphSvg icon={selectedIcon} size={sz} />
                    </div>
                    <span className="font-mono-code text-[10px] text-[var(--muted)] tabular-nums">
                      {sz}px
                    </span>
                  </div>
                ))}
              </div>

              {/* Preview Controls */}
              <div className="shrink-0 flex flex-col gap-5">
                <div className="flex items-center justify-between gap-4">
                  <label
                    htmlFor="inspector-size-range"
                    className="text-xs font-medium text-[var(--muted)]"
                  >
                    Size
                  </label>
                  <div className="flex items-center gap-3 flex-1 max-w-[260px]">
                    <input
                      id="inspector-size-range"
                      type="range"
                      min={24}
                      max={140}
                      step={2}
                      value={inspectorSize}
                      onChange={(e) => onSizeChange(Number(e.target.value))}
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
                      const isInk = swatch.label === "Ink";
                      const active =
                        inspectorColor.toUpperCase() ===
                        swatch.value.toUpperCase();
                      return (
                        <button
                          key={swatch.value}
                          type="button"
                          aria-label={isInk ? "Default ink (adapts to theme)" : `Tint ${swatch.label}`}
                          title={isInk ? "Default ink (adapts to light/dark mode)" : swatch.label}
                          aria-pressed={active}
                          onClick={() => onColorChange(swatch.value)}
                          className={`w-6 h-6 rounded-full border-2 transition-transform ${
                            active
                              ? "scale-110 border-[var(--accent)] ring-2 ring-[var(--accent-ring)]"
                              : "border-[var(--line-strong)] shadow-sm hover:scale-105"
                          }`}
                          style={{
                            backgroundColor: isInk
                              ? inspectorSurface === "dark"
                                ? "#EBF4F2"
                                : "#0B1A17"
                              : swatch.value,
                          }}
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
                      onChange={onColorChange}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-[var(--muted)]">
                    Surface
                  </span>
                  <div
                    role="group"
                    aria-label="Preview surface"
                    className="inline-flex rounded-lg border border-[var(--line)] bg-[var(--paper)] p-0.5 text-[11px] font-medium"
                  >
                    {(["light", "dark"] as InspectorSurface[]).map((surf) => (
                      <button
                        key={surf}
                        type="button"
                        aria-pressed={inspectorSurface === surf}
                        onClick={() => onSurfaceChange(surf)}
                        className={`px-3 py-1 rounded-md capitalize transition-colors ${
                          inspectorSurface === surf
                            ? "bg-[var(--surface)] text-[var(--ink)] shadow-sm"
                            : "text-[var(--muted)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {surf}
                      </button>
                    ))}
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
                    onClick={onToggleGuides}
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

              {/* Copy actions */}
              <div className="shrink-0 grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => onCopy(inspectorJsx, "Copied JSX")}
                  className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 h-10 px-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold hover:bg-[var(--accent-hover)] active:scale-[0.98] transition-all"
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
                    onCopy(
                      toSvg(selectedIcon, {
                        size: inspectorSize,
                        color: inspectorColor,
                        background: null,
                      }),
                      "Copied SVG"
                    )
                  }
                  className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 h-10 px-2.5 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] text-xs font-semibold hover:border-[var(--ink)] active:scale-[0.98] transition-all"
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
                  onClick={() => onCopy(selectedIcon.sourceName, "Copied name")}
                  className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 h-10 px-2.5 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] text-xs font-semibold hover:border-[var(--ink)] active:scale-[0.98] transition-all"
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
                    <polyline points="4 7 4 4 20 4 20 7" />
                    <line x1="9" y1="20" x2="15" y2="20" />
                    <line x1="12" y1="4" x2="12" y2="20" />
                  </svg>
                  Copy name
                </button>
              </div>

              {/* Collections picker (when user created collections) */}
              {collections.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-[var(--muted)]">
                    Collections
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {collections.map((col) => {
                      const inCol = col.symbols.includes(selectedIcon.iconName);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          aria-pressed={inCol}
                          onClick={() =>
                            onToggleInCollection(col.id, selectedIcon.iconName)
                          }
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                            inCol
                              ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                              : "bg-[var(--paper)] border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {inCol ? "✓ " : "+ "}
                          {col.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Verified Upstream Metadata */}
              {(selectedIcon.categories?.length ||
                selectedIcon.family ||
                selectedIcon.style ||
                selectedIcon.keywords?.length) && (
                <div className="shrink-0 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 flex flex-col gap-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    {selectedIcon.family && (
                      <div>
                        <span className="text-[var(--muted)] block text-[11px]">
                          Family
                        </span>
                        <span className="font-mono-code text-[var(--ink)]">
                          {selectedIcon.family}
                        </span>
                      </div>
                    )}
                    {selectedIcon.style && (
                      <div>
                        <span className="text-[var(--muted)] block text-[11px]">
                          Style
                        </span>
                        <span className="font-mono-code text-[var(--ink)]">
                          {selectedIcon.style}
                        </span>
                      </div>
                    )}
                  </div>
                  {selectedIcon.categories && selectedIcon.categories.length > 0 && (
                    <div>
                      <span className="text-[var(--muted)] block text-[11px] mb-1">
                        Categories
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {selectedIcon.categories.map((cat) => (
                          <span
                            key={cat}
                            className="px-2 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--line)] text-[11px] capitalize text-[var(--ink)]"
                          >
                            {formatCategoryLabel(cat)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {selectedIcon.keywords && selectedIcon.keywords.length > 0 && (
                    <div>
                      <span className="text-[var(--muted)] block text-[11px] mb-1">
                        Keywords
                      </span>
                      <p className="text-[11px] text-[var(--ink)] leading-relaxed">
                        {selectedIcon.keywords.join(", ")}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Variants & Related Symbols */}
              {relatedIcons.length > 0 && (
                <div className="shrink-0 flex flex-col gap-3">
                  <span className="text-xs font-medium text-[var(--muted)]">
                    Variants &amp; related
                  </span>
                  <div className="grid grid-cols-5 gap-2.5">
                    {relatedIcons.map((rel) => (
                      <button
                        key={rel.iconName}
                        type="button"
                        onClick={() => {
                          onSelectSymbol(rel);
                          const reduceMotion = window.matchMedia(
                            "(prefers-reduced-motion: reduce)"
                          ).matches;
                          scrollBodyRef.current?.scrollTo({
                            top: 0,
                            behavior: reduceMotion ? "auto" : "smooth",
                          });
                        }}
                        title={`Inspect ${rel.sourceName}`}
                        aria-label={`Inspect related symbol ${rel.sourceName}`}
                        className="rounded-xl border border-[var(--line)] bg-[var(--paper)] hover:border-[var(--line-strong)] p-3 flex items-center justify-center transition-colors"
                      >
                        <GlyphSvg
                          icon={rel}
                          size={22}
                          color={
                            inspectorColor.toUpperCase() === "#0B1A17"
                              ? "var(--ink)"
                              : inspectorColor
                          }
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Code preview */}
              <div className="shrink-0 flex flex-col gap-2">
                <span className="text-xs font-medium text-[var(--muted)]">
                  React JSX
                </span>
                <pre className="code-scroll font-mono-code text-[11px] leading-relaxed p-4 rounded-xl bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)] overflow-x-auto max-h-52">
                  <code>{inspectorJsx}</code>
                </pre>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
