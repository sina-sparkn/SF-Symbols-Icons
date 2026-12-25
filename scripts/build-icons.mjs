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

const icons = JSON.parse(fs.readFileSync(srcIconsPath, "utf8"));
const { categoryMappings } = JSON.parse(fs.readFileSync(srcCatsPath, "utf8"));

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
    const icon = icons[name];
    if (!icon) continue;
    shard[name] = icon;
    if (!symbolMap[name]) {
      symbolMap[name] = safeKey;
    }
  }
  const filename = `${safeKey}.json`;
  fs.writeFileSync(path.join(BY_CAT_DIR, filename), JSON.stringify(shard));
  writtenShards.add(filename);
  shardCount += 1;
}

// 3. Catch any icons not listed under a category into an "other" shard
const otherShard = {};
for (const [name, icon] of Object.entries(icons)) {
  if (!symbolMap[name]) {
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
  `Built ${shardCount} static JSON shards (${Object.keys(symbolMap).length} icons) in public/icons/`
);
