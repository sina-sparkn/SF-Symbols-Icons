import { CDN_MODULE_BASE, CDN_PACKAGE_VERSION } from "@/constants/symbols";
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
const MAX_CONCURRENCY = 10;
const MAX_RETRIES = 2;
const PERSIST_CACHE_KEY = `sf-symbols-icon-cache:v1:${CDN_PACKAGE_VERSION}`;
const PERSIST_CATEGORIES_KEY = `sf-symbols-categories:v1:${CDN_PACKAGE_VERSION}`;
const MAX_PERSISTED_ICONS = 280;

export const iconCache = new Map<string, SymbolIcon>();
const inFlightIcons = new Map<string, Promise<SymbolIcon>>();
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
  const order = Array.isArray(saved.order) ? saved.order : Object.keys(saved.entries);
  for (const name of order) {
    const entry = saved.entries[name];
    if (isValidIconPayload(entry)) {
      iconCache.set(entry.iconName, entry);
      touchOrder(entry.iconName);
    }
  }
}

function schedulePersistCache() {
  if (typeof window === "undefined") return;
  if (persistTimer !== null) return;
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
    const payload: PersistedIconCache = {
      version: CDN_PACKAGE_VERSION,
      order: validOrder,
      entries,
    };
    writeStorageJson(PERSIST_CACHE_KEY, payload);
  }, 600);
}

export function clearSymbolCache() {
  iconCache.clear();
  iconAccessOrder.length = 0;
  inFlightIcons.clear();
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
    m.svgPathData.length > 0 &&
    m.svgPathData.every((p) => p && typeof p.d === "string" && p.d.length > 0)
  );
}

function normalizeIconPayload(mod: SymbolIcon): SymbolIcon {
  const icon: SymbolIcon = {
    iconName: mod.iconName,
    sourceName: mod.sourceName,
    viewBox: mod.viewBox,
    svgPathData: mod.svgPathData.map((p) => ({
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

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new SymbolLoadError("timeout", `Timed out loading ${label}`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function classifyFailure(url: string, err: unknown, name: string): Promise<SymbolLoadError> {
  if (err instanceof SymbolLoadError) return err;
  const msg = err instanceof Error ? err.message : String(err);

  if (typeof fetch === "function") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(url, { method: "HEAD", signal: controller.signal });
      if (res.status === 404 || res.status === 410) {
        return new SymbolLoadError("missing", `Symbol "${name}" was not found (HTTP ${res.status})`);
      }
    } catch {
      // Network error or CORS on HEAD probe; classify as network below
    } finally {
      clearTimeout(timer);
    }
  }

  return new SymbolLoadError("network", msg || `Failed to load "${name}"`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type ModuleImporter = (url: string) => Promise<unknown>;

let customImporter: ModuleImporter | null = null;

/** Used by unit tests to inject a deterministic module loader without network calls. */
export function setModuleImporter(importer: ModuleImporter | null) {
  customImporter = importer;
}

function importModule(url: string): Promise<unknown> {
  if (customImporter) return customImporter(url);
  return import(/* @vite-ignore */ url);
}

async function fetchSingleIconWithRetry(name: string): Promise<SymbolIcon> {
  const url = `${CDN_MODULE_BASE}/${encodeURIComponent(name)}.js`;
  let lastError: SymbolLoadError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const mod = await withTimeout(importModule(url), REQUEST_TIMEOUT_MS, name);
      if (!isValidIconPayload(mod)) {
        throw new SymbolLoadError("invalid", `Invalid symbol payload for "${name}"`);
      }
      return normalizeIconPayload(mod);
    } catch (err) {
      if (err instanceof SymbolLoadError && err.kind === "invalid") {
        throw err;
      }
      const classified =
        err instanceof SymbolLoadError && err.kind === "timeout"
          ? err
          : await classifyFailure(url, err, name);
      lastError = classified;

      // Never retry missing symbols or invalid payloads
      if (classified.kind === "missing" || classified.kind === "invalid") {
        throw classified;
      }
      if (attempt < MAX_RETRIES) {
        const delay = 220 * Math.pow(2.5, attempt);
        await sleep(delay);
      }
    }
  }

  throw lastError ?? new SymbolLoadError("network", `Failed to load "${name}"`);
}

function fetchIconDeduped(name: string): Promise<SymbolIcon> {
  hydratePersistentCache();
  const cached = iconCache.get(name);
  if (cached) {
    touchOrder(name);
    return Promise.resolve(cached);
  }
  const existing = inFlightIcons.get(name);
  if (existing) return existing;

  const task = fetchSingleIconWithRetry(name)
    .then((icon) => {
      iconCache.set(icon.iconName, icon);
      if (icon.iconName !== name) iconCache.set(name, icon);
      touchOrder(icon.iconName);
      schedulePersistCache();
      return icon;
    })
    .finally(() => {
      inFlightIcons.delete(name);
    });

  inFlightIcons.set(name, task);
  return task;
}

export async function loadCategoryMappings(forceRefresh = false): Promise<CategoryMappings> {
  if (!forceRefresh && categoryMappingsCache) return categoryMappingsCache;

  if (!forceRefresh) {
    const persisted = readStorageJson<{ version: string; mappings: CategoryMappings }>(
      PERSIST_CATEGORIES_KEY
    );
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
    const url = `${CDN_MODULE_BASE}/_categories.js`;
    categoryMappingsPromise = (async () => {
      let lastErr: unknown;
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          const mod = (await withTimeout(
            importModule(url),
            REQUEST_TIMEOUT_MS,
            "_categories"
          )) as { categoryMappings?: unknown };
          if (!mod?.categoryMappings || typeof mod.categoryMappings !== "object") {
            throw new SymbolLoadError("invalid", "Invalid category index payload from CDN");
          }
          const mappings = mod.categoryMappings as CategoryMappings;
          categoryMappingsCache = mappings;
          writeStorageJson(PERSIST_CATEGORIES_KEY, {
            version: CDN_PACKAGE_VERSION,
            mappings,
          });
          return mappings;
        } catch (err) {
          lastErr = err;
          if (err instanceof SymbolLoadError && err.kind === "invalid") break;
          if (attempt < MAX_RETRIES) {
            await sleep(250 * Math.pow(2.5, attempt));
          }
        }
      }
      categoryMappingsPromise = null;
      throw lastErr instanceof Error
        ? lastErr
        : new Error("Failed to load category index from CDN");
    })();
  }

  return categoryMappingsPromise;
}

export async function loadIconsBatch(names: string[]): Promise<BatchLoadResult> {
  hydratePersistentCache();
  const uniqueNames = Array.from(new Set(names));
  const toFetch = uniqueNames.filter((n) => !iconCache.has(n));
  const failureMap = new Map<string, SymbolLoadFailure>();

  if (toFetch.length > 0) {
    let cursor = 0;
    const workerCount = Math.min(MAX_CONCURRENCY, toFetch.length);

    const runWorker = async () => {
      while (cursor < toFetch.length) {
        const index = cursor;
        cursor += 1;
        const name = toFetch[index];
        try {
          await fetchIconDeduped(name);
        } catch (err) {
          const kind: SymbolErrorKind =
            err instanceof SymbolLoadError ? err.kind : "network";
          const message = err instanceof Error ? err.message : String(err);
          failureMap.set(name, { name, kind, message });
        }
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  }

  const loaded: SymbolIcon[] = [];
  const failed: SymbolLoadFailure[] = [];
  const missing: string[] = [];

  for (const name of uniqueNames) {
    const icon = iconCache.get(name);
    if (icon) {
      loaded.push(icon);
      continue;
    }
    const failure = failureMap.get(name);
    if (failure) {
      failed.push(failure);
      if (failure.kind === "missing") missing.push(name);
    }
  }

  return { loaded, failed, missing };
}

export async function loadIcons(names: string[]): Promise<SymbolIcon[]> {
  const result = await loadIconsBatch(names);
  if (names.length > 0 && result.loaded.length === 0) {
    const first = result.failed[0];
    throw new Error(
      first?.message ?? "Could not load any requested icon modules from CDN"
    );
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
