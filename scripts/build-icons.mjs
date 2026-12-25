import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "extracted-icons");
const OUT_DIR = path.join(ROOT, "public", "icons");
const BY_CAT_DIR = path.join(OUT_DIR, "by-category");

const srcIconsPath = path.join(SRC_DIR, "icons.json");
const srcCatsPath = path.join(SRC_DIR, "categories.json");
const outCatsPath = path.join(OUT_DIR, "categories.json");

if (!fs.existsSync(srcIconsPath) || !fs.existsSync(srcCatsPath)) {
  if (fs.existsSync(outCatsPath)) {
    console.log("Using existing static icon JSON in public/icons/");
    process.exit(0);
  }
  console.error(
    "ERROR: extracted-icons/icons.json and extracted-icons/categories.json are required to build static icon JSON."
  );
  process.exit(1);
}

const rawIcons = JSON.parse(fs.readFileSync(srcIconsPath, "utf8"));
const { categoryMappings: rawMappings } = JSON.parse(
  fs.readFileSync(srcCatsPath, "utf8")
);

// Upstream meta-categories are release logs or animation capability tags, not topic categories.
const META_CATEGORIES = new Set(["whats_new", "draw", "variable"]);

/** Assign an orphan icon (only present in dropped meta-categories) to its semantic category. */
function classifyOrphan(name) {
  if (/^sf(AirplayAudio|MusicNoteList|ListAndFilm)/.test(name)) return "media";
  if (/^sf(Slowmo|Timelapse)/.test(name)) return "camera__photos";
  if (/^sfBadgePlusRadiowaves/.test(name)) return "connectivity";
  if (/^sf(Envelope|Mail)/.test(name)) return "communication";
  if (/^sfChart/.test(name)) return "commerce";
  if (/^sfOpticid/.test(name)) return "privacy__security";
  if (/^sfHelm/.test(name)) return "transportation";
  if (/^sf(Sun|Rays|AqiMedium|HeatWaves|Thermometer|Umbrella)/.test(name)) {
    return "weather";
  }
  if (/^sf(WaveformPathEcg|HeartGauge)/.test(name)) return "health";
  if (/^sf(Power|Togglepower|Alternatingcurrent|Directcurrent)/.test(name)) {
    return "devices";
  }
  if (/^sf(PlusMinus|MinusPlus)/.test(name)) return "math";
  if (
    /^sf(Text|List|Ellipsis|SquareTextSquare|Line[23]Horizontal)/.test(name)
  ) {
    return "text_formatting";
  }
  if (
    /^sf(Arrow|Arrowtriangle|DockArrow|MenubarArrow|RectanglePortraitAndArrow|SquareAndArrow)/.test(
      name
    )
  ) {
    return "arrows";
  }
  if (
    /^sf(Grid|DotCrosshair|DotSquare|InsetFilled|PlusCircleDashed|PlusSquareDashed|SlashCircle|SmallcircleCircle|SquareStack3d|XmarkOctagon)/.test(
      name
    )
  ) {
    return "shapes";
  }
  return "objects__tools";
}

// Build clean topic-only categoryMappings (no meta-categories, no duplicates)
const categoryMappings = {};
const iconToCats = new Map();

for (const [catKey, names] of Object.entries(rawMappings)) {
  if (META_CATEGORIES.has(catKey)) continue;
  const unique = Array.from(new Set(names)).filter((n) => Boolean(rawIcons[n]));
  categoryMappings[catKey] = unique;
  for (const n of unique) {
    if (!iconToCats.has(n)) iconToCats.set(n, []);
    iconToCats.get(n).push(catKey);
  }
}

// Re-home any icon that existed ONLY inside dropped meta-categories
let rehomedCount = 0;
for (const catKey of META_CATEGORIES) {
  const names = rawMappings[catKey];
  if (!Array.isArray(names)) continue;
  for (const name of names) {
    if (!rawIcons[name] || iconToCats.has(name)) continue;
    const target = classifyOrphan(name);
    if (!categoryMappings[target]) categoryMappings[target] = [];
    categoryMappings[target].push(name);
    iconToCats.set(name, [target]);
    rehomedCount += 1;
  }
}

// Keep categories sorted inside each mapping & icon metadata clean
const cleanIcon = (name) => {
  const icon = rawIcons[name];
  const cats = iconToCats.get(name);
  if (!cats || cats.length === 0) return icon;
  return { ...icon, categories: cats };
};

fs.mkdirSync(BY_CAT_DIR, { recursive: true });

// 1. Write category index (tiny startup payload)
fs.writeFileSync(
  path.join(OUT_DIR, "categories.json"),
  JSON.stringify(categoryMappings)
);

// 2. Write per-category JSON shards in place so live dev servers never hit a missing-file window
const symbolMap = {};
const writtenShards = new Set();
let shardCount = 0;

for (const [catKey, names] of Object.entries(categoryMappings)) {
  const safeKey = catKey.replace(/[^a-zA-Z0-9_-]/g, "_");
  const shard = {};
  for (const name of names) {
    if (!rawIcons[name]) continue;
    shard[name] = cleanIcon(name);
    if (!symbolMap[name]) {
      symbolMap[name] = safeKey;
    }
  }
  const filename = `${safeKey}.json`;
  fs.writeFileSync(path.join(BY_CAT_DIR, filename), JSON.stringify(shard));
  writtenShards.add(filename);
  shardCount += 1;
}

// 3. Catch any non-alias icons not listed under any category into an "other" shard
const otherShard = {};
for (const [name, icon] of Object.entries(rawIcons)) {
  if (!symbolMap[name] && !icon.aliasOf) {
    otherShard[name] = icon;
    symbolMap[name] = "other";
  }
}
if (Object.keys(otherShard).length > 0) {
  fs.writeFileSync(
    path.join(BY_CAT_DIR, "other.json"),
    JSON.stringify(otherShard)
  );
  writtenShards.add("other.json");
  shardCount += 1;
}

// Remove any obsolete shard files from prior builds
for (const existing of fs.readdirSync(BY_CAT_DIR)) {
  if (!writtenShards.has(existing)) {
    fs.rmSync(path.join(BY_CAT_DIR, existing), { force: true });
  }
}

fs.writeFileSync(
  path.join(OUT_DIR, "symbol-map.json"),
  JSON.stringify(symbolMap)
);

fs.writeFileSync(
  path.join(OUT_DIR, "meta.json"),
  JSON.stringify({
    version: "8.1.3",
    totalIcons: Object.keys(symbolMap).length,
    categoryShards: shardCount,
  })
);

console.log(
  `Built ${shardCount} static JSON shards (${Object.keys(symbolMap).length} icons, re-homed ${rehomedCount} from removed meta-categories) in public/icons/`
);
