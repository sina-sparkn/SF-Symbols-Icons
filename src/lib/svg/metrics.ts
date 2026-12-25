// SF Symbols Regular glyphs share a ~20pt metric unit; scale from viewBox so every glyph keeps matching optical size & stroke weight.
export const SF_METRIC_UNIT = 20;

export type ViewBoxRect = {
  minX: number;
  minY: number;
  width: number;
  height: number;
};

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
