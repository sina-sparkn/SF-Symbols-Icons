import { describe, expect, it } from "vitest";
import { getEffectiveViewBox } from "@/lib/svg/metrics";
import {
  buildZipBlob,
  crc32,
  escapeXmlAttr,
  sanitizeExportColor,
  sanitizeExportSize,
  sanitizeFilename,
  toJsx,
  toSvg,
} from "@/services/export";
import type { SymbolIcon } from "@/types/symbol";

const sampleIcon: SymbolIcon = {
  iconName: "sfHeart",
  sourceName: "heart",
  viewBox: "0 0 24 12",
  svgPathData: [{ d: 'M1 1" onclick="evil()', fillOpacity: 0.8 }],
};

describe("export utilities", () => {
  it("escapes XML attributes safely and generates a props-accepting JSX component", () => {
    expect(escapeXmlAttr('a"b<c>&\'d')).toBe("a&quot;b&lt;c&gt;&amp;&apos;d");
    const jsx = toJsx(sampleIcon, { size: 48, color: "#0A7F68" });
    expect(jsx).toContain(
      'export function HeartIcon({ size = 48, color = "#0A7F68", ...props })'
    );
    expect(jsx).toContain("width={size}");
    expect(jsx).toContain("height={Math.round(size * 0.5)}"); // preserves 2:1 aspect ratio
    expect(jsx).toContain("fill={color}");
    expect(jsx).toContain("{...props}");
    expect(jsx).toContain("fillOpacity={0.8}");
    expect(jsx).not.toContain('" onclick="');

    const svg = toSvg(sampleIcon, {
      size: 32,
      color: "javascript:alert(1)",
      background: "#FFFFFF",
    });
    expect(svg).toContain('fill="#0B1A17"'); // sanitized fallback
    expect(svg).toContain('<rect x="0" y="0" width="24" height="12" fill="#FFFFFF" />');
    expect(svg).toContain('fill-opacity="0.8"');
  });

  it("sanitizes filenames, sizes, and colors", () => {
    expect(sanitizeFilename("../../etc/passwd\x00.svg")).toBe("etc_passwd_.svg");
    expect(sanitizeFilename("///")).toBe("symbol");
    expect(sanitizeExportSize(Number.NaN, 24)).toBe(24);
    expect(sanitizeExportSize(99999)).toBe(2048);
    expect(sanitizeExportSize(1)).toBe(8);
    expect(sanitizeExportColor("#30E8C0")).toBe("#30E8C0");
    expect(sanitizeExportColor("red")).toBe("#0B1A17");
  });

  it("computes standard CRC32 and produces a valid ZIP archive header", async () => {
    const check = crc32(new TextEncoder().encode("123456789"));
    expect(check).toBe(0xcbf43926);

    const blob = buildZipBlob([
      { name: "svg/heart.svg", content: "<svg></svg>" },
      { name: "NOTICE.txt", content: "ok" },
    ]);
    expect(blob.type).toBe("application/zip");
    expect(blob.size).toBeGreaterThan(80);
    // Validate ZIP magic bytes via FileReader / ArrayBuffer (jsdom Blob.arrayBuffer)
    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
    const view = new DataView(buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50); // Local file header signature
    expect(view.getUint32(buffer.byteLength - 22, true)).toBe(0x06054b50); // EOCD
    expect(view.getUint16(buffer.byteLength - 12, true)).toBe(2); // entry count
  });

  it("expands overflowing viewBox bounds without altering normal icons", () => {
    const clipped = {
      iconName: "sfBrandFediverse",
      sourceName: "fediverse",
      viewBox: "0 0 100 100",
      svgPathData: [{ d: "M10 -10 L112 50 L50 110 Z" }],
    };
    const fixed = getEffectiveViewBox(clipped);
    expect(fixed.minY).toBeLessThan(-10);
    expect(fixed.minX + fixed.width).toBeGreaterThan(112);
    expect(fixed.minY + fixed.height).toBeGreaterThan(110);
    expect(fixed.minX).toBe(0); // non-overflowing side unchanged

    const svg = toSvg(clipped, { size: 48, color: "#0B1A17" });
    expect(svg).not.toContain('viewBox="0 0 100 100"');

    const normal = {
      iconName: "sfBox",
      sourceName: "box",
      viewBox: "0 0 20 20",
      svgPathData: [{ d: "M2 2 H18 V18 H2 Z" }],
    };
    expect(getEffectiveViewBox(normal)).toEqual({
      minX: 0,
      minY: 0,
      width: 20,
      height: 20,
    });
  });

  it("parses compact SVG arc flags without clipping", () => {
    const arcIcon = {
      iconName: "sfArc",
      sourceName: "arc",
      viewBox: "0 0 20 20",
      svgPathData: [{ d: "M10 0a12 12 0 010 24a12 12 0 010-24z" }],
    };
    const vb = getEffectiveViewBox(arcIcon);
    expect(vb.minX).toBeLessThan(-2);
    expect(vb.minX + vb.width).toBeGreaterThan(22);
    expect(vb.minY + vb.height).toBeGreaterThan(24);
  });
});
