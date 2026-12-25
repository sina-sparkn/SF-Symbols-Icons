import {
  computeSquareFitDimensions,
  formatViewBox,
  getEffectiveViewBox,
} from "@/lib/svg/metrics";
import type { SymbolIcon } from "@/types/symbol";

export type ExportOptions = {
  size?: number;
  color?: string;
  background?: string | null; // null or "transparent" omits <rect>
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_COLOR_RE = /^(currentColor|transparent|#[0-9a-fA-F]{3,8})$/i;

export function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/'/g, "&apos;");
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/\.\.+/g, ".")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 100);
  return cleaned || "symbol";
}

export function sanitizeExportSize(size: number | undefined, fallback = 24): number {
  if (typeof size !== "number" || !Number.isFinite(size)) return fallback;
  return Math.min(2048, Math.max(8, Math.round(size)));
}

export function sanitizeExportColor(color: string | undefined, fallback = "#0B1A17"): string {
  if (typeof color !== "string") return fallback;
  const trimmed = color.trim();
  if (SAFE_COLOR_RE.test(trimmed)) return trimmed;
  return fallback;
}

function resolveBackground(bg: string | null | undefined): string | null {
  if (!bg || bg === "transparent") return null;
  return HEX_COLOR_RE.test(bg.trim()) ? bg.trim() : null;
}

export function toComponentName(sourceName: string): string {
  const parts = sourceName
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
  const joined = parts.join("") || "Symbol";
  const safe = /^[0-9]/.test(joined) ? `Icon${joined}` : `${joined}Icon`;
  return safe.replace(/[^a-zA-Z0-9_]/g, "");
}

export function toJsx(
  icon: SymbolIcon,
  options: number | ExportOptions = 24,
  legacyColor = "currentColor"
): string {
  const opts: ExportOptions =
    typeof options === "number"
      ? { size: options, color: legacyColor }
      : options;
  const size = sanitizeExportSize(opts.size, 24);
  const color = sanitizeExportColor(opts.color, "currentColor");
  const bg = resolveBackground(opts.background);
  const vb = getEffectiveViewBox(icon);
  const vbString = formatViewBox(vb);
  const dims = computeSquareFitDimensions(vbString, size);
  const componentName = toComponentName(icon.sourceName);
  const aspect = dims.width > 0 ? dims.height / dims.width : 1;
  const widthExpr = "{size}";
  const heightExpr =
    Math.abs(aspect - 1) < 0.005
      ? "{size}"
      : `{Math.round(size * ${Math.round(aspect * 1000) / 1000})}`;

  const bgRect = bg
    ? `      <rect x="${vb.minX}" y="${vb.minY}" width="${vb.width}" height="${vb.height}" fill="${escapeXmlAttr(bg)}" />\n`
    : "";

  const paths = icon.svgPathData
    .map((p) => {
      const fill = p.fill ? ` fill="${escapeXmlAttr(p.fill)}"` : "";
      const opacity =
        typeof p.fillOpacity === "number" && Number.isFinite(p.fillOpacity)
          ? ` fillOpacity={${p.fillOpacity}}`
          : "";
      return `      <path d="${escapeXmlAttr(p.d)}"${fill}${opacity} />`;
    })
    .join("\n");

  return [
    `export function ${componentName}({ size = ${size}, color = "${escapeXmlAttr(color)}", ...props }) {`,
    `  return (`,
    `    <svg`,
    `      width=${widthExpr}`,
    `      height=${heightExpr}`,
    `      viewBox="${vbString}"`,
    `      fill={color}`,
    `      xmlns="http://www.w3.org/2000/svg"`,
    `      {...props}`,
    `    >`,
    `${bgRect}${paths}`,
    `    </svg>`,
    `  );`,
    `}`,
  ].join("\n");
}

export function toSvg(icon: SymbolIcon, options: number | ExportOptions = 24, legacyColor = "#0B1A17"): string {
  const opts: ExportOptions =
    typeof options === "number"
      ? { size: options, color: legacyColor }
      : options;
  const size = sanitizeExportSize(opts.size, 24);
  const color = sanitizeExportColor(opts.color, "#0B1A17");
  const bg = resolveBackground(opts.background);
  const vb = getEffectiveViewBox(icon);
  const vbString = formatViewBox(vb);
  const dims = computeSquareFitDimensions(vbString, size);

  const bgRect = bg
    ? `  <rect x="${vb.minX}" y="${vb.minY}" width="${vb.width}" height="${vb.height}" fill="${escapeXmlAttr(bg)}" />\n`
    : "";

  const paths = icon.svgPathData
    .map((p) => {
      const fill = p.fill ? ` fill="${escapeXmlAttr(p.fill)}"` : "";
      const opacity =
        typeof p.fillOpacity === "number" && Number.isFinite(p.fillOpacity)
          ? ` fill-opacity="${p.fillOpacity}"`
          : "";
      return `  <path d="${escapeXmlAttr(p.d)}"${fill}${opacity} />`;
    })
    .join("\n");

  return `<svg width="${dims.width}" height="${dims.height}" viewBox="${vbString}" fill="${escapeXmlAttr(color)}" xmlns="http://www.w3.org/2000/svg">\n${bgRect}${paths}\n</svg>`;
}

export async function exportPngBlob(
  icon: SymbolIcon,
  options: ExportOptions = {}
): Promise<Blob> {
  const size = sanitizeExportSize(options.size, 256);
  const color = sanitizeExportColor(options.color, "#0B1A17");
  const bg = resolveBackground(options.background);
  const svgMarkup = toSvg(icon, { size, color, background: null });
  const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not rasterize symbol SVG to PNG"));
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context is unavailable");

    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);
    }

    const scale = Math.min(
      (size * 0.84) / Math.max(1, img.naturalWidth || size),
      (size * 0.84) / Math.max(1, img.naturalHeight || size)
    );
    const drawW = (img.naturalWidth || size) * scale;
    const drawH = (img.naturalHeight || size) * scale;
    const dx = (size - drawW) / 2;
    const dy = (size - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG encoding failed"));
      }, "image/png");
    });

    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Pure zero-dependency CRC32 + STORE ZIP archive builder (RFC / APPNOTE 2.0 compatible)
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipBlob(files: Array<{ name: string; content: string }>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const safeName = file.name
      .split("/")
      .map((seg) => sanitizeFilename(seg))
      .join("/");
    const nameBytes = encoder.encode(safeName);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Compression method: STORE
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0x5421, true); // Mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true); // End of central directory signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, endRecord], {
    type: "application/zip",
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
