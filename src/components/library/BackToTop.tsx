export const RING_RADIUS = 20;
export const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function BackToTop({
  buttonRef,
  circleRef,
}: {
  buttonRef: React.RefObject<HTMLButtonElement>;
  circleRef: React.RefObject<SVGCircleElement>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="group fixed bottom-5 right-5 z-30 w-12 h-12 rounded-full bg-[var(--surface)] border border-[var(--line)] shadow-[0_10px_28px_-12px_rgba(11,26,23,0.28)] flex items-center justify-center text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
    >
      <svg
        width="48"
        height="48"
        viewBox="0 0 48 48"
        className="absolute inset-0 -rotate-90 pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx="24"
          cy="24"
          r={RING_RADIUS}
          fill="none"
          stroke="var(--line)"
          strokeWidth="2"
        />
        <circle
          ref={circleRef}
          cx="24"
          cy="24"
          r={RING_RADIUS}
          fill="none"
          stroke="var(--mint)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="transition-transform duration-200 group-hover:-translate-y-0.5"
      >
        <line x1="12" y1="19" x2="12" y2="5" />
        <polyline points="6 11 12 5 18 11" />
      </svg>
    </button>
  );
}
