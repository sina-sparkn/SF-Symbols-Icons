// SF Symbols Regular glyphs share a ~20pt metric unit; scale from viewBox so every glyph keeps matching optical size & stroke weight.
export const SF_METRIC_UNIT = 20;

export type ViewBoxRect = {
  minX: number;
  minY: number;
  width: number;
  height: number;
};

type IconGeometry = {
  viewBox: string;
  svgPathData: ReadonlyArray<{ d: string }>;
};

const effectiveViewBoxCache = new WeakMap<IconGeometry, ViewBoxRect>();

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function formatViewBox(vb: ViewBoxRect): string {
  return `${round3(vb.minX)} ${round3(vb.minY)} ${round3(vb.width)} ${round3(vb.height)}`;
}

export function parseViewBox(viewBox: string): ViewBoxRect {
  const parts = viewBox.trim().split(/[\s,]+/).map(Number);
  if (
    parts.length === 4 &&
    parts.every((n) => Number.isFinite(n)) &&
    parts[2] > 0 &&
    parts[3] > 0
  ) {
    return {
      minX: parts[0],
      minY: parts[1],
      width: parts[2],
      height: parts[3],
    };
  }
  return { minX: 0, minY: 0, width: SF_METRIC_UNIT, height: SF_METRIC_UNIT };
}

function cubicAt(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

function expandCubicExtrema(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  cb: (v: number) => void
) {
  cb(p0);
  cb(p3);
  const a = 3 * (-p0 + 3 * p1 - 3 * p2 + p3);
  const b = 6 * (p0 - 2 * p1 + p2);
  const c = 3 * (p1 - p0);
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) > 1e-12) {
      const t = -c / b;
      if (t > 0 && t < 1) cb(cubicAt(p0, p1, p2, p3, t));
    }
    return;
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) return;
  const s = Math.sqrt(disc);
  const t1 = (-b + s) / (2 * a);
  const t2 = (-b - s) / (2 * a);
  if (t1 > 0 && t1 < 1) cb(cubicAt(p0, p1, p2, p3, t1));
  if (t2 > 0 && t2 < 1) cb(cubicAt(p0, p1, p2, p3, t2));
}

function quadAt(p0: number, p1: number, p2: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * p0 + 2 * mt * t * p1 + t * t * p2;
}

function expandQuadExtrema(
  p0: number,
  p1: number,
  p2: number,
  cb: (v: number) => void
) {
  cb(p0);
  cb(p2);
  const denom = p0 - 2 * p1 + p2;
  if (Math.abs(denom) > 1e-12) {
    const t = (p0 - p1) / denom;
    if (t > 0 && t < 1) cb(quadAt(p0, p1, p2, t));
  }
}

function expandArcBounds(
  x1: number,
  y1: number,
  rawRx: number,
  rawRy: number,
  angleDeg: number,
  largeArc: number,
  sweep: number,
  x2: number,
  y2: number,
  expand: (px: number, py: number) => void
) {
  if (x1 === x2 && y1 === y2) return;
  let rx = Math.abs(rawRx);
  let ry = Math.abs(rawRy);
  if (rx === 0 || ry === 0) {
    expand(x2, y2);
    return;
  }
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) {
    const s = Math.sqrt(lam);
    rx *= s;
    ry *= s;
  }
  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const x1p2 = x1p * x1p;
  const y1p2 = y1p * y1p;
  const den = rx2 * y1p2 + ry2 * x1p2;
  const sq =
    den === 0
      ? 0
      : Math.sqrt(Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2) / den) *
        (largeArc === sweep ? -1 : 1);
  const cxp = (sq * (rx * y1p)) / ry;
  const cyp = (sq * -(ry * x1p)) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;

  const angleOf = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const mag = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    const a = Math.acos(Math.max(-1, Math.min(1, dot / (mag || 1))));
    return ux * vy - uy * vx < 0 ? -a : a;
  };

  const t1 = angleOf(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = angleOf(
    (x1p - cxp) / rx,
    (y1p - cyp) / ry,
    (-x1p - cxp) / rx,
    (-y1p - cyp) / ry
  );
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const t2 = t1 + dt;
  const tMin = Math.min(t1, t2);
  const tMax = Math.max(t1, t2);

  const evalAt = (t: number) => {
    const px = rx * Math.cos(t);
    const py = ry * Math.sin(t);
    expand(cx + cos * px - sin * py, cy + sin * px + cos * py);
  };
  evalAt(t1);
  evalAt(t2);

  const bases = [Math.atan2(-ry * sin, rx * cos), Math.atan2(ry * cos, rx * sin)];
  for (const base of bases) {
    for (let k = -2; k <= 2; k++) {
      const a = base + k * Math.PI;
      if (a > tMin && a < tMax) evalAt(a);
    }
  }
}

const NUM_RE = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;

function computePathsBBox(
  paths: ReadonlyArray<{ d: string }>
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const expandX = (px: number) => {
    if (!Number.isFinite(px)) return;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
  };
  const expandY = (py: number) => {
    if (!Number.isFinite(py)) return;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  };
  const expand = (px: number, py: number) => {
    expandX(px);
    expandY(py);
  };

  for (const p of paths) {
    const d = p.d;
    const len = d.length;
    let i = 0;
    let cmd = "";
    let prevCmd = "";
    let x = 0;
    let y = 0;
    let sx = 0;
    let sy = 0;
    let lcx = 0;
    let lcy = 0;

    const skipSep = () => {
      while (i < len) {
        const ch = d.charCodeAt(i);
        if (ch === 32 || ch === 44 || ch === 9 || ch === 10 || ch === 13) i++;
        else break;
      }
    };

    const isCmdChar = (idx: number) => {
      if (idx >= len) return false;
      const ch = d.charCodeAt(idx);
      return (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122);
    };

    const readNum = (): number | null => {
      skipSep();
      NUM_RE.lastIndex = i;
      const m = NUM_RE.exec(d);
      if (!m) return null;
      i = NUM_RE.lastIndex;
      return parseFloat(m[0]);
    };

    const readFlag = (): number | null => {
      skipSep();
      if (i >= len) return null;
      const ch = d[i];
      if (ch === "0" || ch === "1") {
        i++;
        return ch === "1" ? 1 : 0;
      }
      return null;
    };

    while (i < len) {
      skipSep();
      if (i >= len) break;
      if (isCmdChar(i)) {
        cmd = d[i++];
      } else if (!cmd) {
        break;
      }
      const rel = cmd === cmd.toLowerCase();
      const C = cmd.toUpperCase();

      if (C === "M") {
        const nx0 = readNum();
        const ny0 = readNum();
        if (nx0 === null || ny0 === null) break;
        x = sx = (rel ? x : 0) + nx0;
        y = sy = (rel ? y : 0) + ny0;
        expand(x, y);
        cmd = rel ? "l" : "L";
      } else if (C === "L") {
        const nx0 = readNum();
        const ny0 = readNum();
        if (nx0 === null || ny0 === null) break;
        x = (rel ? x : 0) + nx0;
        y = (rel ? y : 0) + ny0;
        expand(x, y);
      } else if (C === "H") {
        const nx0 = readNum();
        if (nx0 === null) break;
        x = (rel ? x : 0) + nx0;
        expandX(x);
      } else if (C === "V") {
        const ny0 = readNum();
        if (ny0 === null) break;
        y = (rel ? y : 0) + ny0;
        expandY(y);
      } else if (C === "C") {
        const a1 = readNum();
        const b1 = readNum();
        const a2 = readNum();
        const b2 = readNum();
        const a3 = readNum();
        const b3 = readNum();
        if (
          a1 === null ||
          b1 === null ||
          a2 === null ||
          b2 === null ||
          a3 === null ||
          b3 === null
        )
          break;
        const ox = rel ? x : 0;
        const oy = rel ? y : 0;
        const x1 = ox + a1;
        const y1 = oy + b1;
        const x2 = ox + a2;
        const y2 = oy + b2;
        const nx = ox + a3;
        const ny = oy + b3;
        expandCubicExtrema(x, x1, x2, nx, expandX);
        expandCubicExtrema(y, y1, y2, ny, expandY);
        lcx = x2;
        lcy = y2;
        x = nx;
        y = ny;
      } else if (C === "S") {
        const a2 = readNum();
        const b2 = readNum();
        const a3 = readNum();
        const b3 = readNum();
        if (a2 === null || b2 === null || a3 === null || b3 === null) break;
        const ox = rel ? x : 0;
        const oy = rel ? y : 0;
        const x1 = /[CcSs]/.test(prevCmd) ? 2 * x - lcx : x;
        const y1 = /[CcSs]/.test(prevCmd) ? 2 * y - lcy : y;
        const x2 = ox + a2;
        const y2 = oy + b2;
        const nx = ox + a3;
        const ny = oy + b3;
        expandCubicExtrema(x, x1, x2, nx, expandX);
        expandCubicExtrema(y, y1, y2, ny, expandY);
        lcx = x2;
        lcy = y2;
        x = nx;
        y = ny;
      } else if (C === "Q") {
        const a1 = readNum();
        const b1 = readNum();
        const a2 = readNum();
        const b2 = readNum();
        if (a1 === null || b1 === null || a2 === null || b2 === null) break;
        const ox = rel ? x : 0;
        const oy = rel ? y : 0;
        const x1 = ox + a1;
        const y1 = oy + b1;
        const nx = ox + a2;
        const ny = oy + b2;
        expandQuadExtrema(x, x1, nx, expandX);
        expandQuadExtrema(y, y1, ny, expandY);
        lcx = x1;
        lcy = y1;
        x = nx;
        y = ny;
      } else if (C === "T") {
        const a2 = readNum();
        const b2 = readNum();
        if (a2 === null || b2 === null) break;
        const ox = rel ? x : 0;
        const oy = rel ? y : 0;
        const x1 = /[QqTt]/.test(prevCmd) ? 2 * x - lcx : x;
        const y1 = /[QqTt]/.test(prevCmd) ? 2 * y - lcy : y;
        const nx = ox + a2;
        const ny = oy + b2;
        expandQuadExtrema(x, x1, nx, expandX);
        expandQuadExtrema(y, y1, ny, expandY);
        lcx = x1;
        lcy = y1;
        x = nx;
        y = ny;
      } else if (C === "A") {
        const rx = readNum();
        const ry = readNum();
        const rot = readNum();
        const la = readFlag();
        const sw = readFlag();
        const a2 = readNum();
        const b2 = readNum();
        if (
          rx === null ||
          ry === null ||
          rot === null ||
          la === null ||
          sw === null ||
          a2 === null ||
          b2 === null
        )
          break;
        const nx = (rel ? x : 0) + a2;
        const ny = (rel ? y : 0) + b2;
        expandArcBounds(x, y, rx, ry, rot, la, sw, nx, ny, expand);
        x = nx;
        y = ny;
      } else if (C === "Z") {
        x = sx;
        y = sy;
      } else {
        i++;
      }
      prevCmd = cmd;
    }
  }

  if (
    !Number.isFinite(minX) ||
    !Number.isFinite(minY) ||
    !Number.isFinite(maxX) ||
    !Number.isFinite(maxY)
  ) {
    return null;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Returns the icon's viewBox, expanding only sides where path geometry overflows
 * upstream bounds (prevents clipped icons like fediverse, duolingo, 11ty, etc.).
 */
export function getEffectiveViewBox(icon: IconGeometry): ViewBoxRect {
  const cached = effectiveViewBoxCache.get(icon);
  if (cached) return cached;

  const vb = parseViewBox(icon.viewBox);
  const bbox = computePathsBBox(icon.svgPathData);
  if (!bbox) {
    effectiveViewBoxCache.set(icon, vb);
    return vb;
  }

  const maxDim = Math.max(vb.width, vb.height);
  const eps = maxDim * 0.0005;
  const pad = maxDim * 0.005;

  const right = vb.minX + vb.width;
  const bottom = vb.minY + vb.height;

  const newMinX = bbox.minX < vb.minX - eps ? bbox.minX - pad : vb.minX;
  const newMinY = bbox.minY < vb.minY - eps ? bbox.minY - pad : vb.minY;
  const newMaxX = bbox.maxX > right + eps ? bbox.maxX + pad : right;
  const newMaxY = bbox.maxY > bottom + eps ? bbox.maxY + pad : bottom;

  const result =
    newMinX === vb.minX &&
    newMinY === vb.minY &&
    newMaxX === right &&
    newMaxY === bottom
      ? vb
      : {
          minX: round3(newMinX),
          minY: round3(newMinY),
          width: round3(newMaxX - newMinX),
          height: round3(newMaxY - newMinY),
        };

  effectiveViewBoxCache.set(icon, result);
  return result;
}

export function computeOpticalDimensions(
  viewBox: string,
  targetSize: number,
  maxWidthMultiplier = 1.55,
  maxHeightMultiplier = 1.28
): { width: number; height: number } {
  const safeSize = Number.isFinite(targetSize) && targetSize > 0 ? targetSize : 24;
  const { width: vbW, height: vbH } = parseViewBox(viewBox);
  const rawW = (vbW / SF_METRIC_UNIT) * safeSize;
  const rawH = (vbH / SF_METRIC_UNIT) * safeSize;
  const scale = Math.min(
    1,
    (safeSize * maxWidthMultiplier) / rawW,
    (safeSize * maxHeightMultiplier) / rawH
  );
  return {
    width: Math.max(1, rawW * scale),
    height: Math.max(1, rawH * scale),
  };
}

export function computeSquareFitDimensions(
  viewBox: string,
  size: number
): { width: number; height: number } {
  const safeSize = Number.isFinite(size) && size > 0 ? Math.min(2048, size) : 24;
  const { width: vbW, height: vbH } = parseViewBox(viewBox);
  const maxDim = Math.max(vbW, vbH);
  return {
    width: Math.round(((vbW / maxDim) * safeSize) * 100) / 100,
    height: Math.round(((vbH / maxDim) * safeSize) * 100) / 100,
  };
}
