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
  family?: string;
  style?: string;
  categories?: string[];
  variants?: Record<string, string>;
  keywords?: string[];
};

export type CategoryMappings = Record<string, string[]>;

export type SymbolErrorKind = "missing" | "network" | "timeout" | "invalid";

export type SymbolLoadFailure = {
  name: string;
  kind: SymbolErrorKind;
  message: string;
};

export type BatchLoadResult = {
  loaded: SymbolIcon[];
  failed: SymbolLoadFailure[];
  missing: string[];
};

export type Filters = "All" | "Outline" | "Filled";

export type ThemePreference = "light" | "dark" | "system";

export type ResolvedTheme = "light" | "dark";

export type InspectorSurface = "light" | "dark";

export type GridDensity = "comfortable" | "compact";

export type SearchScope = "all" | "category";

export type LibraryView = "category" | "favorites" | "recent" | "collection";
