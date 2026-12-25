import { categoryFromSlug, slugifyCategory } from "@/constants/symbols";
import type { Filters, LibraryView, SearchScope } from "@/types/symbol";

export type AppRoute =
  | {
      kind: "home";
      category?: string;
      symbolSourceName?: string;
      query: string;
      filter: Filters;
      scope: SearchScope;
      view: LibraryView;
      collectionId?: string;
    }
  | {
      kind: "not-found";
      pathname: string;
    };

const VALID_FILTERS: Filters[] = ["All", "Outline", "Filled"];

function parseCommonParams(search: string) {
  const params = new URLSearchParams(search);
  const query = (params.get("q") ?? "").slice(0, 120);
  const rawFilter = params.get("filter");
  const filter: Filters =
    rawFilter && VALID_FILTERS.includes(rawFilter as Filters)
      ? (rawFilter as Filters)
      : "All";
  const rawScope = params.get("scope");
  const scope: SearchScope = rawScope === "category" ? "category" : "all";
  const rawView = params.get("view");
  const view: LibraryView =
    rawView === "favorites" || rawView === "recent" || rawView === "collection"
      ? rawView
      : "category";
  const collectionId = params.get("collection") ?? undefined;
  return { query, filter, scope, view, collectionId };
}

export function parseRoute(pathname: string, search = ""): AppRoute {
  const clean = pathname.replace(/\/+$/, "") || "/";
  const common = parseCommonParams(search);

  if (clean === "/") {
    return { kind: "home", ...common };
  }

  if (clean === "/library") {
    return {
      kind: "home",
      ...common,
      view: common.view === "category" ? "favorites" : common.view,
    };
  }

  const categoryMatch = clean.match(/^\/category\/([^/]+)$/);
  if (categoryMatch) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(categoryMatch[1]);
    } catch {
      return { kind: "not-found", pathname: clean };
    }
    const resolved = categoryFromSlug(decoded);
    if (!resolved) {
      return { kind: "not-found", pathname: clean };
    }
    return {
      kind: "home",
      ...common,
      category: resolved,
      view: "category",
    };
  }

  const symbolMatch = clean.match(/^\/symbol\/([^/]+)$/);
  if (symbolMatch) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(symbolMatch[1]);
    } catch {
      return { kind: "not-found", pathname: clean };
    }
    if (!/^[a-zA-Z0-9._-]+( \d+(\.[a-zA-Z0-9._-]+)?)?$/.test(decoded)) {
      return { kind: "not-found", pathname: clean };
    }
    return {
      kind: "home",
      ...common,
      symbolSourceName: decoded.toLowerCase(),
    };
  }

  return { kind: "not-found", pathname: clean };
}

export function buildRouteUrl(state: {
  category?: string;
  symbolSourceName?: string | null;
  query?: string;
  filter?: Filters;
  scope?: SearchScope;
  view?: LibraryView;
  collectionId?: string | null;
}): string {
  let pathname = "/";
  if (state.symbolSourceName) {
    pathname = `/symbol/${encodeURIComponent(state.symbolSourceName)}`;
  } else if (state.view && state.view !== "category") {
    pathname = "/library";
  } else if (state.category) {
    pathname = `/category/${encodeURIComponent(slugifyCategory(state.category))}`;
  }

  const params = new URLSearchParams();
  const q = state.query?.trim();
  if (q) params.set("q", q);
  if (state.filter && state.filter !== "All") params.set("filter", state.filter);
  if (state.scope === "category") params.set("scope", "category");
  if (state.view && state.view !== "category") {
    if (state.view !== "favorites") {
      params.set("view", state.view);
    }
    if (state.view === "collection" && state.collectionId) {
      params.set("collection", state.collectionId);
    }
  }

  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
