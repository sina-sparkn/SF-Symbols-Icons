export const Categories = [
  "arrows",
  "communication",
  "privacy & security",
  "weather",
  "maps",
  "time",
  "health",
  "shapes",
  "objects & tools",
  "human",
  "devices",
  "camera & photos",
  "gaming",
  "connectivity",
  "transportation",
  "accessibility",
  "home",
  "fitness",
  "nature",
  "editing",
  "media",
  "keyboard",
  "commerce",
  "indices",
  "math",
  "text formatting",
].sort();

// Upstream @bradleyhodges/sfsymbols categoryMappings keys (note upstream typo "indicies")
export const CategoryKeyMap: Record<string, string> = {
  "camera & photos": "camera__photos",
  "objects & tools": "objects__tools",
  "privacy & security": "privacy__security",
  "text formatting": "text_formatting",
  indices: "indicies",
};

export const HERO_SPECIMENS = [
  "sfCommand",
  "sfSparkles",
  "sfSunMaxFill",
  "sfWaveform",
  "sfGlobe",
  "sfPaperplaneFill",
];

export const INSPECTOR_SWATCHES = [
  { label: "Ink", value: "#0B1A17" },
  { label: "Teal", value: "#0A7F68" },
  { label: "Mint", value: "#30E8C0" },
  { label: "Amber", value: "#D97706" },
  { label: "Rose", value: "#E11D48" },
];

export const SKELETON_COUNT = 18;
