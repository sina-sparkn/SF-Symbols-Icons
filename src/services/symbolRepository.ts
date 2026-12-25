import { CDN_PACKAGE_VERSION, STATIC_ICONS_BASE } from "@/constants/symbols";
import {
  readStorageJson,
  removeStorage,
  writeStorageJson,
} from "@/lib/storage/safeStorage";
import type {
  BatchLoadResult,
  CategoryMappings,
  SymbolErrorKind,
  SymbolIcon,
  SymbolLoadFailure,
} from "@/types/symbol";

const FILLED_RE = /Fill(?:ed)?(?=[A-Z0-9]|$)/;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_RETRIES = 2;
const PERSIST_CACHE_KEY = `sf-symbols-icon-cache:v2:${CDN_PACKAGE_VERSION}`;
const PERSIST_CATEGORIES_KEY = `sf-symbols-categories:v2:${CDN_PACKAGE_VERSION}`;
const MAX_PERSISTED_ICONS = 280;

export const iconCache = new Map<string, SymbolIcon>();
const shardLoaded = new Set<string>();
const inFlightShards = new Map<string, Promise<Record<string, SymbolIcon>>>();
let symbolMapCache: Record<string, string> | null = null;
let symbolMapPromise: Promise<Record<string, string>> | null = null;
let categoryMappingsCache: CategoryMappings | null = null;
let categoryMappingsPromise: Promise<CategoryMappings> | null = null;
let persistTimer: number | null = null;
let persistentHydrated = false;

type PersistedIconCache = {
  version: string;
  order: string[];
  entries: Record<string, SymbolIcon>;
};

const iconAccessOrder: string[] = [];

function touchOrder(name: string) {
  const idx = iconAccessOrder.indexOf(name);
  if (idx !== -1) iconAccessOrder.splice(idx, 1);
  iconAccessOrder.push(name);
  if (iconAccessOrder.length > MAX_PERSISTED_ICONS) {
    iconAccessOrder.splice(0, iconAccessOrder.length - MAX_PERSISTED_ICONS);
  }
}

function hydratePersistentCache() {
  if (persistentHydrated) return;
  persistentHydrated = true;
  const saved = readStorageJson<PersistedIconCache>(PERSIST_CACHE_KEY);
  if (!saved || saved.version !== CDN_PACKAGE_VERSION || !saved.entries) {
    return;
  }
  const order = Array.isArray(saved.order)
    ? saved.order
    : Object.keys(saved.entries);
  for (const name of order) {
    const entry = saved.entries[name];
    if (isValidIconPayload(entry)) {
      iconCache.set(entry.iconName, entry);
      touchOrder(entry.iconName);
    }
  }
}

function schedulePersistCache() {
  if (typeof window === "undefined" || persistTimer !== null) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    const entries: Record<string, SymbolIcon> = {};
    const validOrder: string[] = [];
    for (const name of iconAccessOrder) {
      const icon = iconCache.get(name);
      if (icon) {
        entries[name] = icon;
        validOrder.push(name);
      }
    }
    writeStorageJson(PERSIST_CACHE_KEY, {
      version: CDN_PACKAGE_VERSION,
      order: validOrder,
      entries,
    });
  }, 600);
}

export function clearSymbolCache() {
  iconCache.clear();
  iconAccessOrder.length = 0;
  shardLoaded.clear();
  inFlightShards.clear();
  symbolMapCache = null;
  symbolMapPromise = null;
  categoryMappingsCache = null;
  categoryMappingsPromise = null;
  persistentHydrated = false;
  if (persistTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(persistTimer);
    persistTimer = null;
  }
  removeStorage(PERSIST_CACHE_KEY);
  removeStorage(PERSIST_CATEGORIES_KEY);
}

export function isValidIconPayload(mod: unknown): mod is SymbolIcon {
  if (!mod || typeof mod !== "object") return false;
  const m = mod as Partial<SymbolIcon>;
  return (
    typeof m.iconName === "string" &&
    m.iconName.length > 0 &&
    typeof m.sourceName === "string" &&
    m.sourceName.length > 0 &&
    typeof m.viewBox === "string" &&
    m.viewBox.trim().split(/[\s,]+/).length === 4 &&
    Array.isArray(m.svgPathData) &&
    m.svgPathData.some((p) => p && typeof p.d === "string" && p.d.length > 0)
  );
}

function normalizeIconPayload(mod: SymbolIcon): SymbolIcon {
  const icon: SymbolIcon = {
    iconName: mod.iconName,
    sourceName: mod.sourceName,
    viewBox: mod.viewBox,
    svgPathData: mod.svgPathData
      .filter((p) => p && typeof p.d === "string" && p.d.length > 0)
      .map((p) => ({
        d: p.d,
        ...(typeof p.fill === "string" ? { fill: p.fill } : {}),
        ...(typeof p.fillOpacity === "number" && Number.isFinite(p.fillOpacity)
          ? { fillOpacity: p.fillOpacity }
          : {}),
      })),
  };

  if (typeof mod.family === "string" && mod.family.trim()) {
    icon.family = mod.family.trim();
  }
  if (typeof mod.style === "string" && mod.style.trim()) {
    icon.style = mod.style.trim();
  }
  if (Array.isArray(mod.categories)) {
    const cats = mod.categories.filter(
      (c): c is string => typeof c === "string" && c.trim().length > 0
    );
    if (cats.length > 0) icon.categories = cats;
  }
  if (mod.variants && typeof mod.variants === "object") {
    const variants: Record<string, string> = {};
    for (const [k, v] of Object.entries(mod.variants)) {
      if (typeof v === "string" && v.trim()) {
        variants[k] = v.trim();
      }
    }
    if (Object.keys(variants).length > 0) icon.variants = variants;
  }
  if (Array.isArray(mod.keywords)) {
    const keywords = mod.keywords.filter(
      (k): k is string => typeof k === "string" && k.trim().length > 0
    );
    if (keywords.length > 0) icon.keywords = keywords;
  }

  return icon;
}

class SymbolLoadError extends Error {
  kind: SymbolErrorKind;
  constructor(kind: SymbolErrorKind, message: string) {
    super(message);
    this.name = "SymbolLoadError";
    this.kind = kind;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type JsonFetcher = (url: string, init?: RequestInit) => Promise<unknown>;

let customFetcher: JsonFetcher | null = null;

/** Used by unit tests to inject a deterministic JSON loader without network calls. */
export function setJsonFetcher(fetcher: JsonFetcher | null) {
  customFetcher = fetcher;
}

async function fetchJsonWithRetry<T>(
  url: string,
  label: string,
  forceFresh = false
): Promise<T> {
  let lastError: SymbolLoadError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    // Bypass stale browser HTTP cache entries on retries or explicit Refresh
    const init: RequestInit =
      forceFresh || attempt > 0 ? { cache: "reload" } : {};

    if (customFetcher) {
      try {
        return (await customFetcher(url, init)) as T;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const kind: SymbolErrorKind =
          err instanceof SymbolLoadError
            ? err.kind
            : /404|not found/i.test(msg)
              ? "missing"
              : "network";
        lastError = new SymbolLoadError(kind, msg || `Failed to load ${label}`);
        if (kind === "missing" || kind === "invalid") throw lastError;
        if (attempt < MAX_RETRIES) {
          await sleep(200 * Math.pow(2.5, attempt));
        }
        continue;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      if (res.status === 404 || res.status === 410) {
        throw new SymbolLoadError(
          "missing",
          `${label} was not found (HTTP ${res.status})`
        );
      }
      if (!res.ok) {
        throw new SymbolLoadError(
          "network",
          `HTTP ${res.status} loading ${label}`
        );
      }
      const contentType = res.headers.get("content-type") ?? "";
      if (contentType && !contentType.includes("json")) {
        throw new SymbolLoadError(
          "invalid",
          `Could not load ${label} (received HTML instead of JSON). Restart the dev server and try again.`
        );
      }
      try {
        return (await res.json()) as T;
      } catch {
        throw new SymbolLoadError(
          "invalid",
          `Could not read ${label} because the response was not valid JSON.`
        );
      }
    } catch (err) {
      if (err instanceof SymbolLoadError) {
        lastError = err;
        if (err.kind === "missing" || err.kind === "invalid") throw err;
      } else if (err instanceof DOMException && err.name === "AbortError") {
        lastError = new SymbolLoadError("timeout", `Timed out loading ${label}`);
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        lastError = new SymbolLoadError(
          "network",
          msg || `Failed to load ${label}`
        );
      }
      if (attempt < MAX_RETRIES) {
        await sleep(200 * Math.pow(2.5, attempt));
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError ?? new SymbolLoadError("network", `Failed to load ${label}`);
}

export async function loadCategoryMappings(
  forceRefresh = false
): Promise<CategoryMappings> {
  if (!forceRefresh && categoryMappingsCache) return categoryMappingsCache;

  if (!forceRefresh) {
    const persisted = readStorageJson<{
      version: string;
      mappings: CategoryMappings;
    }>(PERSIST_CATEGORIES_KEY);
    if (
      persisted &&
      persisted.version === CDN_PACKAGE_VERSION &&
      persisted.mappings &&
      typeof persisted.mappings === "object"
    ) {
      categoryMappingsCache = persisted.mappings;
      return persisted.mappings;
    }
  }

  if (!categoryMappingsPromise || forceRefresh) {
    const url = `${STATIC_ICONS_BASE}/categories.json`;
    categoryMappingsPromise = fetchJsonWithRetry<unknown>(
      url,
      "categories.json",
      forceRefresh
    )
      .then((data) => {
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new SymbolLoadError("invalid", "Invalid category index JSON");
        }
        const mappings = data as CategoryMappings;
        categoryMappingsCache = mappings;
        writeStorageJson(PERSIST_CATEGORIES_KEY, {
          version: CDN_PACKAGE_VERSION,
          mappings,
        });
        return mappings;
      })
      .catch((err) => {
        categoryMappingsPromise = null;
        throw err;
      });
  }

  return categoryMappingsPromise;
}

async function loadSymbolMap(
  forceRefresh = false
): Promise<Record<string, string>> {
  if (!forceRefresh && symbolMapCache) return symbolMapCache;
  if (!symbolMapPromise || forceRefresh) {
    const url = `${STATIC_ICONS_BASE}/symbol-map.json`;
    symbolMapPromise = fetchJsonWithRetry<unknown>(
      url,
      "symbol-map.json",
      forceRefresh
    )
      .then((data) => {
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new SymbolLoadError("invalid", "Invalid symbol map JSON");
        }
        symbolMapCache = data as Record<string, string>;
        return symbolMapCache;
      })
      .catch((err) => {
        symbolMapPromise = null;
        throw err;
      });
  }
  return symbolMapPromise;
}

async function loadCategoryShard(
  shardKey: string,
  forceRefresh = false
): Promise<Record<string, SymbolIcon>> {
  if (!forceRefresh && shardLoaded.has(shardKey)) return {};
  const existing = inFlightShards.get(shardKey);
  if (existing && !forceRefresh) return existing;

  const safeKey = shardKey.replace(/[^a-zA-Z0-9_-]/g, "_");
  const url = `${STATIC_ICONS_BASE}/by-category/${encodeURIComponent(safeKey)}.json`;

  const task = fetchJsonWithRetry<unknown>(
    url,
    `${safeKey}.json`,
    forceRefresh
  )
    .then((data) => {
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new SymbolLoadError("invalid", `Invalid shard JSON for "${safeKey}"`);
      }
      const raw = data as Record<string, unknown>;
      const valid: Record<string, SymbolIcon> = {};
      for (const [k, v] of Object.entries(raw)) {
        if (isValidIconPayload(v)) {
          const normalized = normalizeIconPayload(v);
          valid[k] = normalized;
          iconCache.set(k, normalized);
          if (normalized.iconName !== k) {
            iconCache.set(normalized.iconName, normalized);
          }
        }
      }
      shardLoaded.add(shardKey);
      return valid;
    })
    .finally(() => {
      inFlightShards.delete(shardKey);
    });

  inFlightShards.set(shardKey, task);
  return task;
}

export async function loadIconsBatch(
  names: string[],
  forceRefresh = false
): Promise<BatchLoadResult> {
  hydratePersistentCache();
  const uniqueNames = Array.from(new Set(names));
  const toFetch = forceRefresh
    ? uniqueNames
    : uniqueNames.filter((n) => !iconCache.has(n));
  const failureMap = new Map<string, SymbolLoadFailure>();

  if (toFetch.length > 0) {
    try {
      const symbolMap = await loadSymbolMap(forceRefresh);
      const shardsNeeded = new Set<string>();
      for (const name of toFetch) {
        const shardKey = symbolMap[name];
        if (!shardKey) {
          failureMap.set(name, {
            name,
            kind: "missing",
            message: `Symbol "${name}" was not found in index`,
          });
          continue;
        }
        shardsNeeded.add(shardKey);
      }

      const shardErrors = new Map<string, SymbolLoadFailure>();
      await Promise.all(
        Array.from(shardsNeeded).map(async (shardKey) => {
          try {
            await loadCategoryShard(shardKey, forceRefresh);
          } catch (err) {
            const kind: SymbolErrorKind =
              err instanceof SymbolLoadError ? err.kind : "network";
            const message = err instanceof Error ? err.message : String(err);
            shardErrors.set(shardKey, { name: shardKey, kind, message });
          }
        })
      );

      for (const name of toFetch) {
        if (iconCache.has(name) || failureMap.has(name)) continue;
        const shardKey = symbolMap[name];
        const shardErr = shardKey ? shardErrors.get(shardKey) : undefined;
        failureMap.set(
          name,
          shardErr
            ? { name, kind: shardErr.kind, message: shardErr.message }
            : { name, kind: "invalid", message: `Invalid symbol payload for "${name}"` }
        );
      }
    } catch (err) {
      const kind: SymbolErrorKind =
        err instanceof SymbolLoadError ? err.kind : "network";
      const message = err instanceof Error ? err.message : String(err);
      for (const name of toFetch) {
        failureMap.set(name, { name, kind, message });
      }
    }
  }

  const loaded: SymbolIcon[] = [];
  const failed: SymbolLoadFailure[] = [];
  const missing: string[] = [];

  for (const name of uniqueNames) {
    const icon = iconCache.get(name);
    if (icon) {
      touchOrder(icon.iconName);
      loaded.push(icon);
      continue;
    }
    const failure = failureMap.get(name);
    if (failure) {
      failed.push(failure);
      if (failure.kind === "missing") missing.push(name);
    }
  }

  if (loaded.length > 0) {
    schedulePersistCache();
  }

  return { loaded, failed, missing };
}

export async function loadIcons(names: string[]): Promise<SymbolIcon[]> {
  const result = await loadIconsBatch(names);
  if (names.length > 0 && result.loaded.length === 0) {
    const first = result.failed[0];
    throw new Error(first?.message ?? "Could not load requested symbols");
  }
  return result.loaded;
}

export function getCachedIcon(name: string): SymbolIcon | undefined {
  hydratePersistentCache();
  return iconCache.get(name);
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

export function getBrandAlias(iconName: string): string | null {
  if (/^sfBrand[A-Z0-9]/.test(iconName)) {
    return `sf${iconName.slice(7)}`;
  }
  return null;
}

export function getCanonicalBrandName(iconName: string): string | null {
  if (
    /^sf[A-Z0-9]/.test(iconName) &&
    !/^sfBrand[A-Z0-9]/.test(iconName)
  ) {
    return `sfBrand${iconName.slice(2)}`;
  }
  return null;
}

export function buildCanonicalBrandAliases(
  mappings: CategoryMappings
): Record<string, string> {
  const aliases: Record<string, string> = {};
  const brands = mappings.brands;
  if (!Array.isArray(brands)) return aliases;
  for (const brandName of brands) {
    const alias = getBrandAlias(brandName);
    if (alias) aliases[alias] = brandName;
  }
  return aliases;
}

export function resolveSymbolBySourceName(
  allIconNames: string[],
  sourceName: string
): string | null {
  const target = sourceName.trim().toLowerCase();
  if (!target) return null;

  for (const name of allIconNames) {
    const cached = iconCache.get(name);
    if (cached && cached.sourceName.toLowerCase() === target) {
      return name;
    }
    if (toDisplayName(name) === target) {
      return name;
    }
  }
  // Cold-cache fallback: "airpods.pro.gen1" -> sfAirpodsProGen1
  // Brands are hyphenated upstream: "arch-linux" -> sfBrandArchLinux
  const compact = target.replace(/[. -]/g, "");
  const byCamel =
    allIconNames.find((n) => n.toLowerCase() === `sf${compact}`) ??
    allIconNames.find((n) => n.toLowerCase() === `sfbrand${compact}`);
  if (byCamel) return byCamel;

  // Exact camelCase iconName fallback (e.g. /symbol/sfHeart or /symbol/sfGithub)
  const exact = allIconNames.find((n) => n.toLowerCase() === target);
  if (exact) return exact;

  // Unprefixed brand alias fallback (e.g. /symbol/github or /symbol/sfGithub -> sfBrandGithub)
  const allSet = new Set(allIconNames.map((n) => n.toLowerCase()));
  for (const name of allIconNames) {
    const alias = getBrandAlias(name);
    if (alias && alias.toLowerCase() === target) {
      return name;
    }
    if (
      /^sfBrand[A-Z0-9]/.test(name) &&
      toDisplayName(`sf${name.slice(7)}`) === target
    ) {
      return name;
    }
  }
  const possibleBrand = target.startsWith("sf")
    ? `sfbrand${target.slice(2)}`
    : `sfbrand${target}`;
  if (allSet.has(possibleBrand)) {
    return allIconNames.find((n) => n.toLowerCase() === possibleBrand) ?? null;
  }
  return null;
}
