import { computeOpticalDimensions, parseViewBox } from "@/lib/svg/metrics";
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
  const vb = parseViewBox(icon.viewBox);
  const { width, height } = computeOpticalDimensions(icon.viewBox, size);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`${vb.minX} ${vb.minY} ${vb.width} ${vb.height}`}
      fill={color ?? "currentColor"}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={
        className ? `max-w-full max-h-full ${className}` : "max-w-full max-h-full"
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
