import { describe, expect, it } from "vitest";
import { buildRouteUrl, parseRoute } from "@/lib/router/routes";

describe("routes", () => {
  it("parses home, category, symbol, and 404 routes", () => {
    expect(parseRoute("/", "?q=heart&filter=Filled&scope=category")).toEqual({
      kind: "home",
      query: "heart",
      filter: "Filled",
      scope: "category",
      view: "category",
      collectionId: undefined,
    });

    const cat = parseRoute("/category/camera-and-photos");
    expect(cat.kind).toBe("home");
    if (cat.kind === "home") {
      expect(cat.category).toBe("camera & photos");
    }

    const whatsNew = parseRoute("/category/whats-new");
    expect(whatsNew.kind).toBe("home");
    if (whatsNew.kind === "home") {
      expect(whatsNew.category).toBe("what's new");
    }

    const brands = parseRoute("/category/brands");
    expect(brands.kind).toBe("home");
    if (brands.kind === "home") {
      expect(brands.category).toBe("brands");
    }

    const sym = parseRoute("/symbol/arrow.right");
    expect(sym.kind).toBe("home");
    if (sym.kind === "home") {
      expect(sym.symbolSourceName).toBe("arrow.right");
    }

    expect(parseRoute("/unknown/page").kind).toBe("not-found");
    expect(parseRoute("/category/not-a-category").kind).toBe("not-found");
    expect(parseRoute("/symbol/bad%20script").kind).toBe("not-found");
  });

  it("builds clean shareable URLs", () => {
    expect(
      buildRouteUrl({
        category: "camera & photos",
        query: "lens",
        filter: "Outline",
        scope: "category",
        view: "category",
      })
    ).toBe("/category/camera-and-photos?q=lens&filter=Outline&scope=category");

    expect(
      buildRouteUrl({
        symbolSourceName: "heart.fill",
        filter: "All",
        view: "category",
      })
    ).toBe("/symbol/heart.fill");

    expect(buildRouteUrl({ view: "favorites" })).toBe("/library");
    expect(buildRouteUrl({ view: "recent" })).toBe("/library?view=recent");
    expect(parseRoute("/library")).toEqual({
      kind: "home",
      query: "",
      filter: "All",
      scope: "all",
      view: "favorites",
      collectionId: undefined,
    });
  });
});
