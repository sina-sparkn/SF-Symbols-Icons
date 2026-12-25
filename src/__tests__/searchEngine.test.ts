import { describe, expect, it } from "vitest";
import {
  boundedLevenshtein,
  buildSymbolIndex,
  findRelatedSymbols,
  highlightSegments,
  normalizeQuery,
  searchSymbols,
} from "@/lib/search/searchEngine";
import type { SymbolIcon } from "@/types/symbol";

const SAMPLE_POOL = [
  "sfHeart",
  "sfHeartFill",
  "sfHeartCircle",
  "sfArrowRight",
  "sfArrowRightCircle",
  "sfArrowRightCircleFill",
  "sfEnvelope",
  "sfEnvelopeFill",
  "sfTrash",
  "sfCalendar",
  "sfGear",
  "sfStar",
  "sfSpinningTop",
  "sfMapPin",
];

describe("searchEngine", () => {
  it("normalizes punctuation and stop words", () => {
    const res = normalizeQuery("  rounded-arrow pointing right! ");
    expect(res.effectiveTokens).toEqual(["rounded", "arrow", "right!"]);
    expect(normalizeQuery("   ").effectiveTokens).toEqual([]);
  });

  it("ranks exact match above prefix, synonym, and fuzzy matches", () => {
    const index = buildSymbolIndex(SAMPLE_POOL);
    const results = searchSymbols(SAMPLE_POOL, "heart", index);
    expect(results[0]).toBe("sfHeart");
    expect(results.slice(0, 3)).toContain("sfHeartFill");
    expect(results.slice(0, 3)).toContain("sfHeartCircle");
  });

  it("supports synonyms without unrelated substring noise", () => {
    const index = buildSymbolIndex(SAMPLE_POOL);
    const mail = searchSymbols(SAMPLE_POOL, "email", index);
    expect(mail[0]).toBe("sfEnvelope");

    const del = searchSymbols(SAMPLE_POOL, "delete", index);
    expect(del[0]).toBe("sfTrash");

    const pin = searchSymbols(SAMPLE_POOL, "pin", index);
    expect(pin[0]).toBe("sfMapPin");
    expect(pin.indexOf("sfMapPin")).toBeLessThan(pin.indexOf("sfSpinningTop"));
  });

  it("finds multi-word natural queries like 'rounded arrow pointing right'", () => {
    const index = buildSymbolIndex(SAMPLE_POOL);
    const results = searchSymbols(SAMPLE_POOL, "rounded arrow pointing right", index);
    expect(results[0]).toMatch(/sfArrowRightCircle/);
  });

  it("ranks 'hart' typo for heart icons ahead of chart substring icons", () => {
    const pool = ["sfChartBar", "sfChartLineUptrendXyaxis", "sfChart", "sfHeart", "sfHeartFill"];
    const index = buildSymbolIndex(pool);
    const results = searchSymbols(pool, "hart", index);
    expect(results[0]).toBe("sfHeart");
    expect(results.indexOf("sfHeart")).toBeLessThan(results.indexOf("sfChart"));
    expect(results.indexOf("sfHeartFill")).toBeLessThan(results.indexOf("sfChart"));
  });

  it("tolerates typos via bounded Levenshtein distance", () => {
    expect(boundedLevenshtein("calender", "calendar", 2)).toBe(1);
    const index = buildSymbolIndex(SAMPLE_POOL);
    const results = searchSymbols(SAMPLE_POOL, "calender", index);
    expect(results[0]).toBe("sfCalendar");
  });

  it("highlights matching segments accurately", () => {
    const parts = highlightSegments("arrow.right.circle", "arrow circle");
    expect(parts.filter((p) => p.match).map((p) => p.text)).toEqual([
      "arrow",
      "circle",
    ]);
    expect(parts.map((p) => p.text).join("")).toBe("arrow.right.circle");
  });

  it("uses verified variants and family stem for related symbols", () => {
    const heart: SymbolIcon = {
      iconName: "sfHeart",
      sourceName: "heart",
      family: "heart",
      viewBox: "0 0 24 24",
      svgPathData: [{ d: "M0 0h24v24H0z" }],
      variants: {
        fill: "sfHeartFill",
        circle: "sfHeartCircle",
      },
    };
    const related = findRelatedSymbols(heart, SAMPLE_POOL, 6);
    expect(related).toEqual(["sfHeartFill", "sfHeartCircle"]);
  });
});
