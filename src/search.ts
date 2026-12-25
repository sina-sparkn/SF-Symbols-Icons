import { iconCache, toDisplayName } from "./symbols";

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
};

function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (needle[i] === haystack[j]) i++;
  }
  return i === needle.length;
}

function scoreName(
  display: string,
  segments: string[],
  compact: string,
  queryDot: string,
  queryCompact: string,
  tokens: string[],
  synonymTargets: string[]
): number {
  // Prefer shorter canonical glyphs when scores tie
  const lengthBonus = Math.max(0, 60 - display.length);

  if (display === queryDot || compact === queryCompact) {
    return 1000 + lengthBonus;
  }
  if (display.startsWith(`${queryDot}.`)) {
    return 820 + lengthBonus;
  }
  if (display.startsWith(queryDot) || compact.startsWith(queryCompact)) {
    return 700 + lengthBonus;
  }

  // Multi-token match against dot-separated symbol segments
  if (tokens.every((t) => segments.includes(t))) {
    return 560 + lengthBonus;
  }
  if (tokens.every((t) => segments.some((s) => s.startsWith(t)))) {
    return 440 + lengthBonus;
  }
  if (tokens.every((t) => display.includes(t))) {
    return 320 + lengthBonus;
  }

  // Intent / synonym expansion match (segment-aware to avoid false hits like "pin" -> "spinning")
  if (synonymTargets.length > 0) {
    for (const target of synonymTargets) {
      if (display === target) return 300 + lengthBonus;
      if (display.startsWith(`${target}.`)) return 270 + lengthBonus;
      if (segments.includes(target)) return 245 + lengthBonus;
      if (segments.some((s) => s.startsWith(target))) return 210 + lengthBonus;
    }
  }

  // Lightweight typo/subsequence fallback for queries >= 3 chars
  if (queryCompact.length >= 3 && isSubsequence(queryCompact, compact)) {
    return 90 + lengthBonus;
  }

  return 0;
}

export function searchSymbols(names: string[], rawQuery: string): string[] {
  const cleaned = rawQuery
    .trim()
    .toLowerCase()
    .replace(/[-_./\s]+/g, " ")
    .trim();
  if (!cleaned) return names;

  const tokens = cleaned.split(" ").filter(Boolean);
  const queryDot = tokens.join(".");
  const queryCompact = tokens.join("");

  const synonymTargets = Array.from(
    new Set(tokens.flatMap((t) => SYNONYMS[t] ?? []))
  );

  const scored: Array<[string, number]> = [];
  for (const name of names) {
    const display = iconCache.get(name)?.sourceName ?? toDisplayName(name);
    const segments = display.split(".");
    const compact = segments.join("");
    const score = scoreName(
      display,
      segments,
      compact,
      queryDot,
      queryCompact,
      tokens,
      synonymTargets
    );
    if (score > 0) {
      scored.push([name, score]);
    }
  }

  scored.sort((a, b) => b[1] - a[1] || a[0].length - b[0].length);
  return scored.map(([name]) => name);
}
