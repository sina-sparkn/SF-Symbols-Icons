import { useState, useEffect, useRef, useCallback } from "react";

type HSV = { h: number; s: number; v: number };

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

function hexToHsv(hex: string): HSV {
  const full = normalizeHex(hex) ?? "#0B1A17";
  const r = parseInt(full.slice(1, 3), 16) / 255;
  const g = parseInt(full.slice(3, 5), 16) / 255;
  const b = parseInt(full.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { h: h * 360, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex({ h, s, v }: HSV): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function ColorPickerPopover({
  color,
  isCustomActive,
  onChange,
}: {
  color: string;
  isCustomActive: boolean;
  onChange: (hex: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(color));
  const [hexDraft, setHexDraft] = useState(color.toUpperCase());
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const svRef = useRef<HTMLDivElement | null>(null);
  const hueRef = useRef<HTMLDivElement | null>(null);
  const hsvRef = useRef<HSV>(hsv);
  const draggingSvRef = useRef(false);
  const draggingHueRef = useRef(false);

  const previewHex = hsvToHex(hsv);

  const commitHex = useCallback(
    (hex: string) => {
      onChange(hex.toUpperCase());
    },
    [onChange]
  );

  // Sync local draft when preset swatch changes externally (not mid-drag)
  useEffect(() => {
    if (draggingSvRef.current || draggingHueRef.current) return;
    const upper = color.toUpperCase();
    setHexDraft(upper);
    const nextHsv = hexToHsv(upper);
    if (hsvToHex(hsvRef.current) !== upper) {
      hsvRef.current = nextHsv;
      setHsv(nextHsv);
    }
  }, [color]);

  // Close on outside click or Escape (stop propagation so parent modal stays open)
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        const valid = normalizeHex(hexDraft);
        if (valid) commitHex(valid);
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, hexDraft, commitHex]);

  // Pure local preview updates during pointer drag — commit once on pointerup
  const updateSvPreview = useCallback((clientX: number, clientY: number) => {
    const box = svRef.current?.getBoundingClientRect();
    if (!box || box.width === 0 || box.height === 0) return;
    const s = clamp((clientX - box.left) / box.width, 0, 1);
    const v = clamp(1 - (clientY - box.top) / box.height, 0, 1);
    const next = { ...hsvRef.current, s, v };
    hsvRef.current = next;
    setHsv(next);
    setHexDraft(hsvToHex(next));
  }, []);

  const updateHuePreview = useCallback((clientX: number) => {
    const box = hueRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const h = clamp((clientX - box.left) / box.width, 0, 1) * 360;
    const next = { ...hsvRef.current, h };
    hsvRef.current = next;
    setHsv(next);
    setHexDraft(hsvToHex(next));
  }, []);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-label="Custom color spectrum"
        aria-expanded={open}
        title="Custom color"
        onClick={() => setOpen((v) => !v)}
        className={`block w-6 h-6 rounded-full cursor-pointer transition-transform ${
          isCustomActive || open
            ? "scale-110 ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]"
            : "shadow-[0_0_0_2px_var(--surface),0_1px_4px_rgba(11,26,23,0.25)] hover:scale-105"
        }`}
        style={{
          background:
            "conic-gradient(from 0deg, #ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)",
        }}
      />

      {open && (
        <div
          role="dialog"
          aria-label="Custom color picker"
          className="absolute right-0 top-9 z-50 w-[236px] max-w-[calc(100vw-3rem)] rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 shadow-[0_18px_48px_-16px_rgba(0,0,0,0.34)] flex flex-col gap-3"
        >
          {/* 2D Saturation / Value spectrum */}
          <div
            ref={svRef}
            role="application"
            aria-label="Saturation and brightness spectrum"
            tabIndex={0}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 0.1 : 0.04;
              let { s, v } = hsvRef.current;
              let changed = true;
              if (e.key === "ArrowRight") s = clamp(s + step, 0, 1);
              else if (e.key === "ArrowLeft") s = clamp(s - step, 0, 1);
              else if (e.key === "ArrowUp") v = clamp(v + step, 0, 1);
              else if (e.key === "ArrowDown") v = clamp(v - step, 0, 1);
              else changed = false;
              if (changed) {
                e.preventDefault();
                const next = { ...hsvRef.current, s, v };
                hsvRef.current = next;
                setHsv(next);
                const hex = hsvToHex(next);
                setHexDraft(hex);
                commitHex(hex);
              }
            }}
            onPointerDown={(e) => {
              draggingSvRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSvPreview(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingSvRef.current) return;
              updateSvPreview(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (!draggingSvRef.current) return;
              draggingSvRef.current = false;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              commitHex(hsvToHex(hsvRef.current));
            }}
            onPointerCancel={() => {
              draggingSvRef.current = false;
            }}
            className="relative h-36 w-full rounded-xl overflow-hidden cursor-crosshair select-none touch-none"
            style={{
              backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
              backgroundImage:
                "linear-gradient(to top, #000 0%, transparent 100%), linear-gradient(to right, #fff 0%, transparent 100%)",
              backgroundClip: "padding-box",
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.45)]"
              style={{
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
                backgroundColor: previewHex,
              }}
            />
          </div>

          {/* Custom cross-browser hue spectrum bar */}
          <div
            ref={hueRef}
            role="slider"
            tabIndex={0}
            aria-label="Hue"
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            aria-valuetext={`${Math.round(hsv.h)} degrees`}
            onKeyDown={(e) => {
              if (
                e.key === "ArrowRight" ||
                e.key === "ArrowLeft" ||
                e.key === "Home" ||
                e.key === "End"
              ) {
                e.preventDefault();
                const h =
                  e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? 360
                      : (hsvRef.current.h + (e.key === "ArrowRight" ? 6 : -6) + 360) %
                        360;
                const next = { ...hsvRef.current, h };
                hsvRef.current = next;
                setHsv(next);
                const hex = hsvToHex(next);
                setHexDraft(hex);
                commitHex(hex);
              }
            }}
            onPointerDown={(e) => {
              draggingHueRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateHuePreview(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingHueRef.current) return;
              updateHuePreview(e.clientX);
            }}
            onPointerUp={(e) => {
              if (!draggingHueRef.current) return;
              draggingHueRef.current = false;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              commitHex(hsvToHex(hsvRef.current));
            }}
            onPointerCancel={() => {
              draggingHueRef.current = false;
            }}
            className="relative h-3.5 w-full rounded-full cursor-pointer select-none touch-none overflow-visible"
            style={{
              background:
                "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.45)]"
              style={{
                left: `${(hsv.h / 360) * 100}%`,
                backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
              }}
            />
          </div>

          {/* Hex input inside the spectrum popover */}
          <div className="flex items-center gap-2">
            <label className="flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--paper)] border border-[var(--line)] focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent-ring)] transition-all">
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded-full border border-[var(--line-strong)] shrink-0"
                style={{ backgroundColor: previewHex }}
              />
              <input
                type="text"
                value={hexDraft}
                maxLength={7}
                spellCheck={false}
                aria-label="Hex color code"
                placeholder="#0B1A17"
                onChange={(e) => {
                  const next = e.target.value;
                  setHexDraft(next);
                  const valid = normalizeHex(next);
                  if (valid) {
                    const nextHsv = hexToHsv(valid);
                    hsvRef.current = nextHsv;
                    setHsv(nextHsv);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const valid = normalizeHex(hexDraft);
                    if (valid) {
                      commitHex(valid);
                      setOpen(false);
                    }
                  }
                }}
                onBlur={() => {
                  const valid = normalizeHex(hexDraft);
                  if (valid) {
                    setHexDraft(valid);
                    commitHex(valid);
                  } else {
                    setHexDraft(color.toUpperCase());
                  }
                }}
                className="font-mono-code text-xs text-[var(--ink)] bg-transparent w-full uppercase focus:outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                const valid = normalizeHex(hexDraft) ?? previewHex;
                commitHex(valid);
                setOpen(false);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--ink)] text-[var(--ink-inverse)] text-xs font-semibold hover:bg-[var(--accent)] hover:text-white transition-colors shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
