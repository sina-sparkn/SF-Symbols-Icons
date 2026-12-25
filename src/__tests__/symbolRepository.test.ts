import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearSymbolCache,
  loadIconsBatch,
  resolveSymbolBySourceName,
  setModuleImporter,
} from "@/services/symbolRepository";

const makeValidIcon = (iconName: string, sourceName: string) => ({
  iconName,
  sourceName,
  viewBox: "0 0 20 20",
  svgPathData: [{ d: "M0 0h10v10H0z" }],
  categories: ["shapes"],
});

describe("symbolRepository", () => {
  beforeEach(() => {
    clearSymbolCache();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    setModuleImporter(null);
    clearSymbolCache();
  });

  it("deduplicates concurrent requests for the same symbol", async () => {
    const importer = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return makeValidIcon("sfHeart", "heart");
    });
    setModuleImporter(importer);

    const [a, b] = await Promise.all([
      loadIconsBatch(["sfHeart"]),
      loadIconsBatch(["sfHeart"]),
    ]);
    expect(importer).toHaveBeenCalledTimes(1);
    expect(a.loaded[0]?.iconName).toBe("sfHeart");
    expect(b.loaded[0]?.iconName).toBe("sfHeart");
  });

  it("supports partial success and reports failed/missing symbols separately", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ status: 404 }))
    );

    const importer = vi.fn(async (url: string) => {
      if (url.includes("sfMissing")) {
        throw new TypeError("Failed to fetch dynamically imported module");
      }
      if (url.includes("sfBad")) {
        return { iconName: "sfBad" }; // invalid payload
      }
      return makeValidIcon("sfStar", "star");
    });
    setModuleImporter(importer);

    const res = await loadIconsBatch(["sfStar", "sfMissing", "sfBad"]);
    expect(res.loaded.map((i) => i.iconName)).toEqual(["sfStar"]);
    expect(res.missing).toEqual(["sfMissing"]);
    expect(res.failed.map((f) => f.kind)).toContain("missing");
    expect(res.failed.map((f) => f.kind)).toContain("invalid");
    // Missing and invalid symbols are NOT retried
    const missingCalls = importer.mock.calls.filter((c) =>
      String(c[0]).includes("sfMissing")
    );
    expect(missingCalls).toHaveLength(1);
  });

  it("retries transient network failures with backoff and succeeds", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("offline");
      })
    );
    let attempts = 0;
    setModuleImporter(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("Transient network error");
      }
      return makeValidIcon("sfSun", "sun.max");
    });

    const res = await loadIconsBatch(["sfSun"]);
    expect(attempts).toBe(2);
    expect(res.loaded[0]?.sourceName).toBe("sun.max");
    expect(res.failed).toHaveLength(0);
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
