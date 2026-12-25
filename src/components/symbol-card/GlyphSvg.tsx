import {
  computeOpticalDimensions,
  formatViewBox,
  getEffectiveViewBox,
} from "@/lib/svg/metrics";
import type { SymbolIcon } from "@/types/symbol";

export function GlyphSvg({
  icon,
  size,
  color,
  className,
}: {
  icon: SymbolIcon;
  size: number;
  color?: string;
  className?: string;
}) {
  const vb = getEffectiveViewBox(icon);
  const vbString = formatViewBox(vb);
  const { width, height } = computeOpticalDimensions(vbString, size);

  return (
    <svg
      width={width}
      height={height}
      viewBox={vbString}
      fill={color ?? "currentColor"}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={
        className
          ? `max-w-full max-h-full overflow-visible ${className}`
          : "max-w-full max-h-full overflow-visible"
      }
    >
      {icon.svgPathData.map((path, idx) => (
        <path
          key={idx}
          d={path.d}
          fill={path.fill}
          fillOpacity={path.fillOpacity}
        />
      ))}
    </svg>
  );
}
