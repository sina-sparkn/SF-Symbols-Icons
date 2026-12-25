import { describe, expect, it } from "vitest";
import { parseRoute } from "@/lib/router/routes";
import { resolveSymbolBySourceName } from "@/services/symbolRepository";

describe("cold-cache deep links", () => {
  it("does not 404 names containing a space", () => {
    expect(parseRoute("/symbol/arrow.clockwise.circle%202").kind).toBe("home");
  });

  it("resolves names with digit segments", () => {
    const names = ["sfAirpodsProGen1", "sfSquareGrid3x3MiddleFilled"];
    expect(resolveSymbolBySourceName(names, "airpods.pro.gen1")).toBe(names[0]);
    expect(resolveSymbolBySourceName(names, "square.grid.3x3.middle.filled")).toBe(names[1]);
  });
});
