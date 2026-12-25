export const Categories = [
  "accessibility",
  "arrows",
  "automotive",
  "brands",
  "camera & photos",
  "commerce",
  "communication",
  "connectivity",
  "devices",
  "draw",
  "editing",
  "fitness",
  "gaming",
  "health",
  "home",
  "human",
  "indices",
  "keyboard",
  "maps",
  "math",
  "media",
  "nature",
  "objects & tools",
  "privacy & security",
  "shapes",
  "text formatting",
  "time",
  "transportation",
  "variable",
  "weather",
  "what's new",
].sort();

// Upstream @bradleyhodges/sfsymbols categoryMappings keys (note upstream typo "indicies")
export const CategoryKeyMap: Record<string, string> = {
  "camera & photos": "camera__photos",
  "objects & tools": "objects__tools",
  "privacy & security": "privacy__security",
  "text formatting": "text_formatting",
  "what's new": "whats_new",
  indices: "indicies",
};

export const CategoryKeyToLabel: Record<string, string> = Object.entries(
  CategoryKeyMap
).reduce<Record<string, string>>((acc, [label, key]) => {
  acc[key] = label;
  return acc;
}, {});

export function formatCategoryLabel(raw: string): string {
  return CategoryKeyToLabel[raw] ?? raw.replace(/__/g, " & ").replace(/_/g, " ");
}

export function slugifyCategory(category: string): string {
  return category
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function categoryFromSlug(slug: string): string | null {
  const clean = slug.toLowerCase().trim();
  for (const cat of Categories) {
    if (slugifyCategory(cat) === clean || cat.toLowerCase() === clean) {
      return cat;
    }
  }
  return null;
}

export const INITIAL_HERO_ICON = "sfCommand";

export const INSPECTOR_SWATCHES = [
  { label: "Ink", value: "#0B1A17" },
  { label: "Teal", value: "#0A7F68" },
  { label: "Mint", value: "#30E8C0" },
  { label: "Amber", value: "#D97706" },
  { label: "Rose", value: "#E11D48" },
];

export const DEFAULT_TINT_COLOR = INSPECTOR_SWATCHES[0].value;
export const DEFAULT_CATEGORY = "accessibility";
export const SKELETON_COUNT = 18;
export const ITEMS_PER_PAGE = 42;
export const MAX_BULK_EXPORT_COUNT = 25;
export const COLOR_TTL_MS = 24 * 60 * 60 * 1000;
export const SUGGESTED_SEARCHES = [
  "heart",
  "arrow right",
  "email",
  "star",
  "sun",
  "lock",
];
export const PREVIEW_MULTI_SIZES = [16, 24, 32, 48] as const;
export const PNG_EXPORT_SIZES = [64, 128, 256, 512, 1024] as const;
export const CDN_PACKAGE_VERSION = "8.1.3";
export const CDN_MODULE_BASE = `https://cdn.jsdelivr.net/npm/@bradleyhodges/sfsymbols@${CDN_PACKAGE_VERSION}/dist/module`;
