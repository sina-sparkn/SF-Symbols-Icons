import { formatCategoryLabel } from "@/constants/symbols";
import {
  getBrandAlias,
  getCachedIcon,
  toDisplayName,
} from "@/services/symbolRepository";
import type { CategoryMappings, SymbolIcon } from "@/types/symbol";

// Common intent/synonym mappings -> Apple SF Symbols canonical terms
const SYNONYMS: Record<string, string[]> = {
  mail: ["envelope"],
  email: ["envelope"],
  inbox: ["tray", "envelope"],
  msg: ["message", "bubble"],
  message: ["message", "bubble"],
  chat: ["bubble", "message"],
  comment: ["bubble", "text.bubble"],
  delete: ["trash"],
  remove: ["trash", "minus", "xmark"],
  bin: ["trash"],
  settings: ["gear", "slider"],
  setting: ["gear", "slider"],
  config: ["gear", "wrench"],
  prefs: ["gear", "slider"],
  search: ["magnifyingglass"],
  find: ["magnifyingglass"],
  zoom: ["magnifyingglass"],
  close: ["xmark"],
  cancel: ["xmark"],
  exit: ["xmark", "rectangle.portrait.and.arrow.right"],
  add: ["plus"],
  new: ["plus"],
  create: ["plus"],
  home: ["house"],
  main: ["house"],
  user: ["person"],
  profile: ["person"],
  account: ["person"],
  avatar: ["person.circle"],
  love: ["heart"],
  like: ["heart", "hand.thumbsup"],
  fav: ["star", "heart"],
  favorite: ["star", "heart"],
  time: ["clock", "timer"],
  watch: ["clock", "applewatch"],
  alarm: ["alarm", "clock"],
  photo: ["photo", "camera"],
  image: ["photo"],
  pic: ["photo"],
  picture: ["photo"],
  gallery: ["photo.on.rectangle", "photo"],
  music: ["music", "waveform", "speaker"],
  audio: ["speaker", "waveform"],
  sound: ["speaker", "waveform"],
  volume: ["speaker"],
  mute: ["speaker.slash", "mic.slash"],
  copy: ["doc.on.doc", "doc.on.clipboard"],
  paste: ["doc.on.clipboard", "clipboard"],
  duplicate: ["doc.on.doc"],
  share: ["square.and.arrow.up", "paperplane"],
  send: ["paperplane"],
  export: ["square.and.arrow.up"],
  download: ["arrow.down", "tray.and.arrow.down"],
  upload: ["arrow.up", "tray.and.arrow.up"],
  save: ["square.and.arrow.down", "arrow.down"],
  location: ["mappin", "location"],
  pin: ["mappin", "pin"],
  gps: ["location"],
  map: ["map", "mappin"],
  money: ["dollarsign", "banknote", "creditcard"],
  pay: ["creditcard", "dollarsign"],
  price: ["tag", "dollarsign"],
  wallet: ["wallet", "creditcard"],
  shop: ["cart", "bag"],
  buy: ["cart", "bag"],
  store: ["bag", "storefront"],
  security: ["lock", "shield"],
  auth: ["lock", "key"],
  password: ["key", "lock"],
  key: ["key"],
  check: ["checkmark"],
  done: ["checkmark"],
  ok: ["checkmark"],
  success: ["checkmark.circle", "checkmark"],
  tick: ["checkmark"],
  warn: ["exclamationmark.triangle", "exclamationmark"],
  warning: ["exclamationmark.triangle", "exclamationmark"],
  alert: ["exclamationmark", "bell"],
  error: ["xmark.circle", "exclamationmark"],
  danger: ["exclamationmark.triangle"],
  info: ["info"],
  help: ["questionmark"],
  about: ["info.circle"],
  menu: ["line.3.horizontal", "list"],
  hamburger: ["line.3.horizontal"],
  dark: ["moon"],
  light: ["sun.max"],
  theme: ["moon", "sun.max"],
  edit: ["pencil", "square.and.pencil"],
  write: ["pencil"],
  pen: ["pencil"],
  code: ["curlybraces", "chevron.left.forwardslash.chevron.right"],
  dev: ["terminal", "hammer", "curlybraces"],
  terminal: ["terminal"],
  wifi: ["wifi"],
  internet: ["wifi", "globe"],
  network: ["network", "wifi", "globe"],
  folder: ["folder"],
  dir: ["folder"],
  file: ["doc"],
  document: ["doc"],
  notify: ["bell"],
  notification: ["bell"],
  ring: ["bell"],
  calendar: ["calendar"],
  date: ["calendar"],
  event: ["calendar"],
  call: ["phone"],
  tel: ["phone"],
  video: ["video", "play"],
  movie: ["film", "play"],
  film: ["film"],
  eye: ["eye"],
  view: ["eye"],
  hide: ["eye.slash"],
  show: ["eye"],
  refresh: ["arrow.clockwise", "arrow.triangle"],
  reload: ["arrow.clockwise"],
  sync: ["arrow.triangle.2.circlepath", "arrow.clockwise"],
  link: ["link"],
  url: ["link"],
  chain: ["link"],
  bug: ["ladybug", "ant"],
  issue: ["exclamationmark.circle", "ladybug"],
  star: ["star"],
  bookmark: ["bookmark"],
  flag: ["flag"],
  cloud: ["cloud"],
  weather: ["cloud", "sun.max"],
  battery: ["battery"],
  bluetooth: ["wave.3", "antenna"],
  print: ["printer"],
  filter: ["line.3.horizontal.decrease"],
  sort: ["arrow.up.arrow.down"],
  back: ["chevron.left", "arrow.left"],
  prev: ["chevron.left", "arrow.left"],
  next: ["chevron.right", "arrow.right"],
  forward: ["chevron.right", "arrow.right"],
  up: ["arrow.up", "chevron.up"],
  down: ["arrow.down", "chevron.down"],
  left: ["arrow.left", "chevron.left"],
  right: ["arrow.right", "chevron.right"],
  rounded: ["circle", "capsule"],
  round: ["circle"],
  circular: ["circle"],
  outlined: ["circle", "square"],
  filled: ["fill"],
  solid: ["fill"],
};

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "pointing",
  "with",
  "for",
  "of",
  "to",
  "in",
  "on",
  "icon",
  "symbol",
  "glyph",
]);

export type IndexedSymbol = {
  iconName: string;
  display: string;
  segments: string[];
  compact: string;
  categories: string[];
  keywords: string[];
};

export type SymbolIndex = Map<string, IndexedSymbol>;

export function buildSymbolIndex(
  names: string[],
  mappings?: CategoryMappings
): SymbolIndex {
  const categoryByName = new Map<string, string[]>();
  if (mappings) {
    for (const [rawCat, list] of Object.entries(mappings)) {
      const label = formatCategoryLabel(rawCat).toLowerCase();
      for (const name of list) {
        let bucket = categoryByName.get(name);
        if (!bucket) {
          bucket = [];
          categoryByName.set(name, bucket);
        }
        if (!bucket.includes(label)) bucket.push(label);
      }
    }
  }

  const index: SymbolIndex = new Map();
  for (const name of names) {
    const cached = getCachedIcon(name);
    const display = (cached?.sourceName ?? toDisplayName(name)).toLowerCase();
    const segments = display.split(".").filter(Boolean);
    const categories = categoryByName.get(name) ?? [];
    const keywords = (cached?.keywords ?? []).map((k) => k.toLowerCase());
    const alias = getBrandAlias(name);
    if (alias) {
      const aliasLower = alias.toLowerCase();
      if (!keywords.includes(aliasLower)) keywords.push(aliasLower);
    }
    index.set(name, {
      iconName: name,
      display,
      segments,
      compact: segments.join(""),
      categories,
      keywords,
    });
  }
  return index;
}

export function normalizeQuery(raw: string): {
  tokens: string[];
  effectiveTokens: string[];
  queryDot: string;
  queryCompact: string;
} {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[-_./\s]+/g, " ")
    .trim();
  if (!cleaned) {
    return { tokens: [], effectiveTokens: [], queryDot: "", queryCompact: "" };
  }
  const tokens = cleaned.split(" ").filter(Boolean);
  const filtered = tokens.filter((t) => !STOP_WORDS.has(t));
  const effectiveTokens = filtered.length > 0 ? filtered : tokens;
  return {
    tokens,
    effectiveTokens,
    queryDot: effectiveTokens.join("."),
    queryCompact: effectiveTokens.join(""),
  };
}

function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (needle[i] === haystack[j]) i++;
  }
  return i === needle.length;
}

/** Bounded Levenshtein edit distance — returns maxDist + 1 early when exceeded. */
export function boundedLevenshtein(a: string, b: string, maxDist: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

function matchesTokenOrSynonym(entry: IndexedSymbol, token: string): number {
  if (entry.segments.includes(token)) return 4;
  if (entry.segments.some((s) => s.startsWith(token))) return 3;
  if (entry.display.includes(token)) return 2.2;
  if (entry.keywords.some((k) => k === token || k.includes(token))) return 2;

  const syns = SYNONYMS[token];
  if (syns) {
    for (const target of syns) {
      if (entry.display === target || entry.display.startsWith(`${target}.`)) return 2.5;
      const tSegs = target.split(".");
      if (tSegs.every((ts) => entry.segments.includes(ts))) return 2.1;
      if (tSegs.every((ts) => entry.segments.some((s) => s.startsWith(ts)))) return 1.5;
    }
  }

  if (entry.categories.some((c) => c.includes(token))) return 1.2;

  if (token.length >= 4) {
    const maxDist = token.length >= 6 ? 2 : 1;
    for (const seg of entry.segments) {
      if (boundedLevenshtein(token, seg, maxDist) <= maxDist) return 1.3;
    }
  }
  return 0;
}

function scoreEntry(
  entry: IndexedSymbol,
  queryDot: string,
  queryCompact: string,
  tokens: string[],
  synonymTargets: string[]
): number {
  // Prefer shorter canonical glyphs when scores tie
  const lengthBonus = Math.max(0, 50 - entry.display.length * 0.8);

  // 1. Exact symbol-name match
  if (entry.display === queryDot || entry.compact === queryCompact) {
    return 1200 + lengthBonus;
  }

  // 2. Exact word/segment match (all tokens match whole segments in any order)
  if (tokens.length > 0 && tokens.every((t) => entry.segments.includes(t))) {
    const ordered = entry.display.startsWith(`${queryDot}.`);
    return (ordered ? 980 : 900) + lengthBonus;
  }

  // 3. Prefix match
  if (entry.display.startsWith(`${queryDot}.`)) {
    return 820 + lengthBonus;
  }
  if (entry.display.startsWith(queryDot) || entry.compact.startsWith(queryCompact)) {
    return 720 + lengthBonus;
  }

  // 4. Multi-token segment prefix match
  if (tokens.length > 0 && tokens.every((t) => entry.segments.some((s) => s.startsWith(t)))) {
    return 580 + lengthBonus;
  }

  // 4b. Single-token typo match (distance 1 on a whole segment, e.g. "hart" -> "heart")
  // MUST outrank mid-word substring matches like "hart" inside "chart"
  if (tokens.length === 1 && queryCompact.length >= 4) {
    let bestScore = 0;
    for (let i = 0; i < entry.segments.length; i++) {
      const seg = entry.segments[i];
      if (boundedLevenshtein(queryCompact, seg, 1) === 1) {
        const isFirstSeg = i === 0 ? 40 : 0;
        const sameFirstChar = seg[0] === queryCompact[0] ? 50 : 0;
        bestScore = Math.max(bestScore, 410 + isFirstSeg + sameFirstChar);
      }
    }
    if (bestScore > 0) {
      return bestScore + lengthBonus;
    }
  }

  // 4c. Substring / keyword match
  if (
    tokens.length > 0 &&
    tokens.every(
      (t) =>
        entry.display.includes(t) ||
        entry.keywords.some((k) => k.includes(t))
    )
  ) {
    return 360 + lengthBonus;
  }

  // 5. Combined token + synonym/category/fuzzy match (handles e.g. "rounded arrow pointing right")
  if (tokens.length > 1) {
    let total = 0;
    let hits = 0;
    for (const token of tokens) {
      const m = matchesTokenOrSynonym(entry, token);
      if (m > 0) {
        hits += 1;
        total += m;
      }
    }
    if (hits === tokens.length) {
      return 310 + total * 18 + lengthBonus;
    }
  }

  // 5b. Alias & synonym match (segment-aware to avoid false hits like "pin" -> "spinning")
  if (synonymTargets.length > 0) {
    let bestSyn = 0;
    for (const target of synonymTargets) {
      if (entry.display === target) bestSyn = Math.max(bestSyn, 300);
      else if (entry.display.startsWith(`${target}.`)) bestSyn = Math.max(bestSyn, 275);
      else if (entry.segments.includes(target)) bestSyn = Math.max(bestSyn, 245);
      else if (entry.segments.some((s) => s.startsWith(target))) bestSyn = Math.max(bestSyn, 210);
      else {
        const parts = target.split(".");
        if (parts.length > 1 && parts.every((p) => entry.segments.includes(p))) {
          bestSyn = Math.max(bestSyn, 235);
        }
      }
    }
    if (bestSyn > 0) return bestSyn + lengthBonus;
  }

  // Category-aware direct query hit
  if (
    tokens.length > 0 &&
    tokens.every((t) => entry.categories.some((c) => c.includes(t)))
  ) {
    return 185 + lengthBonus;
  }

  // 6. Fuzzy match (bounded Levenshtein distance)
  if (tokens.length === 1 && queryCompact.length >= 4) {
    const maxDist = queryCompact.length >= 6 ? 2 : 1;
    let bestDist = maxDist + 1;
    for (const seg of entry.segments) {
      const d = boundedLevenshtein(queryCompact, seg, maxDist);
      if (d < bestDist) bestDist = d;
    }
    if (bestDist <= maxDist) {
      return (bestDist === 1 ? 170 : 140) + lengthBonus;
    }
  }

  // 7. Subsequence fallback for queries >= 3 chars
  if (queryCompact.length >= 3 && isSubsequence(queryCompact, entry.compact)) {
    return 90 + lengthBonus;
  }

  return 0;
}

export function searchSymbols(
  names: string[],
  rawQuery: string,
  index?: SymbolIndex
): string[] {
  const { effectiveTokens, queryDot, queryCompact } = normalizeQuery(rawQuery);
  if (effectiveTokens.length === 0) return names;

  const synonymTargets = Array.from(
    new Set(effectiveTokens.flatMap((t) => SYNONYMS[t] ?? []))
  );

  const scored: Array<[string, number]> = [];
  for (const name of names) {
    let entry = index?.get(name);
    if (!entry) {
      const cached = getCachedIcon(name);
      const display = (cached?.sourceName ?? toDisplayName(name)).toLowerCase();
      const segments = display.split(".").filter(Boolean);
      entry = {
        iconName: name,
        display,
        segments,
        compact: segments.join(""),
        categories: [],
        keywords: (cached?.keywords ?? []).map((k) => k.toLowerCase()),
      };
    }

    const score = scoreEntry(
      entry,
      queryDot,
      queryCompact,
      effectiveTokens,
      synonymTargets
    );
    if (score > 0) scored.push([name, score]);
  }

  scored.sort((a, b) => b[1] - a[1] || a[0].length - b[0].length || a[0].localeCompare(b[0]));
  return scored.map(([name]) => name);
}

export type HighlightPart = {
  text: string;
  match: boolean;
};

export function highlightSegments(text: string, rawQuery: string): HighlightPart[] {
  const { effectiveTokens } = normalizeQuery(rawQuery);
  if (effectiveTokens.length === 0) return [{ text, match: false }];

  const lower = text.toLowerCase();
  const ranges: Array<[number, number]> = [];
  const sortedTokens = [...effectiveTokens].sort((a, b) => b.length - a.length);

  for (const token of sortedTokens) {
    let idx = lower.indexOf(token);
    while (idx !== -1) {
      ranges.push([idx, idx + token.length]);
      idx = lower.indexOf(token, idx + token.length);
    }
  }

  if (ranges.length === 0) return [{ text, match: false }];

  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: Array<[number, number]> = [];
  for (const [start, end] of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && start <= prev[1]) {
      prev[1] = Math.max(prev[1], end);
    } else {
      merged.push([start, end]);
    }
  }

  const parts: HighlightPart[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) parts.push({ text: text.slice(cursor, start), match: false });
    parts.push({ text: text.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts;
}

export function findRelatedSymbols(
  target: SymbolIcon,
  allNames: string[],
  limit = 12
): string[] {
  const results: string[] = [];
  const seen = new Set<string>([target.iconName]);
  const allSet = new Set(allNames);

  const pushIfValid = (name: string) => {
    if (!seen.has(name) && allSet.has(name) && results.length < limit) {
      seen.add(name);
      results.push(name);
    }
  };

  // 1. Verified upstream variants first
  if (target.variants) {
    for (const variantName of Object.values(target.variants)) {
      pushIfValid(variantName);
    }
  }

  // 2. Same family / base stem siblings (e.g. "heart" -> "heart.badge.plus", "heart.text.square")
  const base = (target.family ?? target.sourceName.split(".")[0]).toLowerCase();
  if (base && results.length < limit) {
    const siblings: Array<[string, number]> = [];
    for (const name of allNames) {
      if (seen.has(name)) continue;
      const disp = (getCachedIcon(name)?.sourceName ?? toDisplayName(name)).toLowerCase();
      if (disp === base || disp.startsWith(`${base}.`)) {
        siblings.push([name, disp.length]);
      }
    }
    siblings.sort((a, b) => a[1] - b[1]);
    for (const [name] of siblings) {
      pushIfValid(name);
      if (results.length >= limit) break;
    }
  }

  return results;
}
