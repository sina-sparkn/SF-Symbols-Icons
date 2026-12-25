import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearSymbolCache,
  loadIconsBatch,
  resolveSymbolBySourceName,
  setJsonFetcher,
} from "@/services/symbolRepository";

const makeValidIcon = (iconName: string, sourceName: string) => ({
  iconName,
  sourceName,
  viewBox: "0 0 20 20",
  svgPathData: [{ d: "M0 0h10v10H0z" }],
  categories: ["shapes"],
});

describe("symbolRepository (static JSON)", () => {
  beforeEach(() => {
    clearSymbolCache();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    setJsonFetcher(null);
    clearSymbolCache();
  });

  it("deduplicates concurrent shard requests for symbols in the same category", async () => {
    const fetcher = vi.fn(async (url: string) => {
      await new Promise((r) => setTimeout(r, 15));
      if (url.endsWith("/symbol-map.json")) {
        return { sfHeart: "health", sfHeartFill: "health" };
      }
      if (url.endsWith("/by-category/health.json")) {
        return {
          sfHeart: makeValidIcon("sfHeart", "heart"),
          sfHeartFill: makeValidIcon("sfHeartFill", "heart.fill"),
        };
      }
      throw new Error(`404 ${url}`);
    });
    setJsonFetcher(fetcher);

    const [a, b] = await Promise.all([
      loadIconsBatch(["sfHeart"]),
      loadIconsBatch(["sfHeartFill"]),
    ]);
    const shardCalls = fetcher.mock.calls.filter((c) =>
      String(c[0]).includes("/by-category/health.json")
    );
    expect(shardCalls).toHaveLength(1);
    expect(a.loaded[0]?.iconName).toBe("sfHeart");
    expect(b.loaded[0]?.iconName).toBe("sfHeartFill");
  });

  it("reports missing and invalid symbols without retrying missing entries", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.endsWith("/symbol-map.json")) {
        return { sfStar: "shapes", sfBad: "shapes" };
      }
      if (url.endsWith("/by-category/shapes.json")) {
        return {
          sfStar: makeValidIcon("sfStar", "star"),
          sfBad: { iconName: "sfBad" },
        };
      }
      throw new Error(`404 ${url}`);
    });
    setJsonFetcher(fetcher);

    const res = await loadIconsBatch(["sfStar", "sfMissing", "sfBad"]);
    expect(res.loaded.map((i) => i.iconName)).toEqual(["sfStar"]);
    expect(res.missing).toEqual(["sfMissing"]);
    expect(res.failed.map((f) => f.kind)).toContain("missing");
    expect(res.failed.map((f) => f.kind)).toContain("invalid");
  });

  it("retries transient network failures with cache: 'reload' and succeeds", async () => {
    let attempts = 0;
    const inits: Array<RequestInit | undefined> = [];
    setJsonFetcher(async (url, init) => {
      if (url.endsWith("/symbol-map.json")) {
        return { sfSun: "weather" };
      }
      attempts += 1;
      inits.push(init);
      if (attempts === 1) {
        throw new TypeError("Transient network error");
      }
      return { sfSun: makeValidIcon("sfSun", "sun.max") };
    });

    const res = await loadIconsBatch(["sfSun"]);
    expect(attempts).toBe(2);
    expect(inits[1]?.cache).toBe("reload");
    expect(res.loaded[0]?.sourceName).toBe("sun.max");
    expect(res.failed).toHaveLength(0);
  });

  it("drops empty trailing path placeholders while keeping valid icons", async () => {
    setJsonFetcher(async (url) => {
      if (url.endsWith("/symbol-map.json")) {
        return { sfTransmission: "automotive" };
      }
      return {
        sfTransmission: {
          iconName: "sfTransmission",
          sourceName: "transmission",
          viewBox: "0 0 20 20",
          svgPathData: [{ d: "M0 0h10v10H0z" }, { d: "", fillOpacity: 0.85 }],
        },
      };
    });

    const res = await loadIconsBatch(["sfTransmission"]);
    expect(res.failed).toHaveLength(0);
    expect(res.loaded[0]?.svgPathData).toHaveLength(1);
  });

  it("resolves source names and brand aliases cleanly for /symbol/:name routes", () => {
    const names = ["sfHeart", "sfArrowRight", "sfSunMaxFill", "sfBrandGithub"];
    expect(resolveSymbolBySourceName(names, "arrow.right")).toBe("sfArrowRight");
    expect(resolveSymbolBySourceName(names, "HEART")).toBe("sfHeart");
    expect(resolveSymbolBySourceName(names, "sfGithub")).toBe("sfBrandGithub");
    expect(resolveSymbolBySourceName(names, "github")).toBe("sfBrandGithub");
    expect(resolveSymbolBySourceName(names, "brand.github")).toBe("sfBrandGithub");
    expect(resolveSymbolBySourceName(names, "nonexistent")).toBeNull();
  });
});
