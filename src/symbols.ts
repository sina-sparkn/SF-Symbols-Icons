export type SymbolPath = {
  d: string;
  fill?: string;
  fillOpacity?: number;
};

export type SymbolIcon = {
  iconName: string;
  sourceName: string;
  viewBox: string;
  svgPathData: SymbolPath[];
};

export type CategoryMappings = Record<string, string[]>;

const CDN_BASE =
  "https://cdn.jsdelivr.net/npm/@bradleyhodges/sfsymbols@8.1.3/dist/module";
const FILLED_RE = /Fill(?:ed)?(?=[A-Z0-9]|$)/;

let categoryMappingsPromise: Promise<CategoryMappings> | null = null;
export const iconCache = new Map<string, SymbolIcon>();

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isValidIcon(mod: unknown): mod is SymbolIcon {
  if (!mod || typeof mod !== "object") return false;
  const m = mod as Partial<SymbolIcon>;
  return (
    typeof m.iconName === "string" &&
    typeof m.sourceName === "string" &&
    typeof m.viewBox === "string" &&
    Array.isArray(m.svgPathData) &&
    m.svgPathData.every((p) => p && typeof p.d === "string")
  );
}

export function loadCategoryMappings(): Promise<CategoryMappings> {
  if (!categoryMappingsPromise) {
    categoryMappingsPromise = import(
      /* @vite-ignore */ `${CDN_BASE}/_categories.js`
    )
      .then((mod: { categoryMappings?: unknown }) => {
        if (!mod?.categoryMappings || typeof mod.categoryMappings !== "object") {
          throw new Error("Invalid category index payload from CDN");
        }
        return mod.categoryMappings as CategoryMappings;
      })
      .catch((err) => {
        categoryMappingsPromise = null;
        throw err;
      });
  }
  return categoryMappingsPromise;
}

export async function loadIcons(names: string[]): Promise<SymbolIcon[]> {
  const missing = names.filter((n) => !iconCache.has(n));
  if (missing.length > 0) {
    const results = await Promise.allSettled(
      missing.map((name) =>
        import(/* @vite-ignore */ `${CDN_BASE}/${encodeURIComponent(name)}.js`).then(
          (mod: unknown) => {
            if (!isValidIcon(mod)) {
              throw new Error(`Invalid icon payload for ${name}`);
            }
            return {
              iconName: mod.iconName,
              sourceName: mod.sourceName,
              viewBox: mod.viewBox,
              svgPathData: mod.svgPathData,
            };
          }
        )
      )
    );
    let loaded = 0;
    for (const res of results) {
      if (res.status === "fulfilled") {
        iconCache.set(res.value.iconName, res.value);
        loaded += 1;
      }
    }
    const cachedCount = names.filter((n) => iconCache.has(n)).length;
    if (loaded === 0 && cachedCount === 0) {
      throw new Error("Could not load any requested icon modules from CDN");
    }
  }
  return names
    .map((n) => iconCache.get(n))
    .filter((x): x is SymbolIcon => Boolean(x));
}

export function toDisplayName(iconName: string): string {
  return iconName
    .replace(/^sf/, "")
    .replace(/([a-z])([A-Z])/g, "$1.$2")
    .replace(/([a-zA-Z])([0-9])/g, "$1.$2")
    .replace(/([0-9])([A-Z])/g, "$1.$2")
    .toLowerCase();
}

export function isFilledIcon(iconName: string): boolean {
  return FILLED_RE.test(iconName);
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_") || "symbol";
}

export function toJsx(icon: SymbolIcon, size = 24, color = "currentColor"): string {
  const paths = icon.svgPathData
    .map((p) => {
      const fill = p.fill ? ` fill="${escapeAttr(p.fill)}"` : "";
      const opacity =
        typeof p.fillOpacity === "number" && Number.isFinite(p.fillOpacity)
          ? ` fillOpacity={${p.fillOpacity}}`
          : "";
      return `  <path d="${escapeAttr(p.d)}"${fill}${opacity} />`;
    })
    .join("\n");
  return `<svg\n  width="${size}"\n  height="${size}"\n  viewBox="${escapeAttr(icon.viewBox)}"\n  fill="${escapeAttr(color)}"\n  xmlns="http://www.w3.org/2000/svg"\n>\n${paths}\n</svg>`;
}

export function toSvg(icon: SymbolIcon, size = 24, color = "#0B1A17"): string {
  const paths = icon.svgPathData
    .map((p) => {
      const fill = p.fill ? ` fill="${escapeAttr(p.fill)}"` : "";
      const opacity =
        typeof p.fillOpacity === "number" && Number.isFinite(p.fillOpacity)
          ? ` fill-opacity="${p.fillOpacity}"`
          : "";
      return `  <path d="${escapeAttr(p.d)}"${fill}${opacity} />`;
    })
    .join("\n");
  return `<svg width="${size}" height="${size}" viewBox="${escapeAttr(icon.viewBox)}" fill="${escapeAttr(color)}" xmlns="http://www.w3.org/2000/svg">\n${paths}\n</svg>`;
}
