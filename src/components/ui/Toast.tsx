import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useToastStore } from "@/store/toast";

export function Toast() {
  const message = useToastStore((s) => s.message);
  const isError = useToastStore((s) => s.isError);
  const visible = useToastStore((s) => s.visible);
  const id = useToastStore((s) => s.id);
  const toastRef = useRef<HTMLDivElement | null>(null);
  const checkRef = useRef<SVGPathElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const el = toastRef.current;
    const check = checkRef.current;
    if (!el || id === 0) return;

    tlRef.current?.kill();
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (visible) {
      if (reduceMotion) {
        gsap.set(el, { autoAlpha: 1, y: 0, scale: 1 });
        if (check) gsap.set(check, { strokeDashoffset: 0 });
        return;
      }

      const tl = gsap.timeline();
      if (check) {
        const len = check.getTotalLength ? check.getTotalLength() : 20;
        gsap.set(check, { strokeDasharray: len, strokeDashoffset: len });
      }
      tl.fromTo(
        el,
        { autoAlpha: 0, y: 20, scale: 0.86 },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: 0.42,
          ease: "back.out(1.45)",
          force3D: true,
          overwrite: "auto",
        }
      );
      if (check) {
        tl.to(
          check,
          { strokeDashoffset: 0, duration: 0.28, ease: "power2.out" },
          "-=0.22"
        );
      }
      tlRef.current = tl;
    } else if (reduceMotion) {
      gsap.set(el, { autoAlpha: 0, y: 0, scale: 1 });
    } else {
      tlRef.current = gsap.timeline().to(el, {
        autoAlpha: 0,
        y: 12,
        scale: 0.92,
        duration: 0.22,
        ease: "power3.in",
        force3D: true,
        overwrite: "auto",
      });
    }

    return () => {
      tlRef.current?.kill();
    };
  }, [id, visible, isError]);

  return (
    <div className="fixed inset-x-0 bottom-6 z-[60] flex justify-center pointer-events-none px-4">
      <div
        ref={toastRef}
        role="status"
        aria-live="polite"
        className={`will-change-transform inline-flex items-center gap-2 pl-2 pr-3.5 py-2 rounded-full text-xs font-semibold tracking-[-0.01em] backdrop-blur-xl border shadow-[0_20px_50px_-16px_rgba(11,26,23,0.42),0_0_0_1px_rgba(255,255,255,0.06)_inset] invisible pointer-events-none ${
          isError
            ? "bg-[rgba(159,18,57,0.94)] border-[rgba(255,255,255,0.16)] text-white"
            : "bg-[rgba(11,26,23,0.94)] border-[rgba(255,255,255,0.14)] text-white"
        }`}
      >
        <span
          aria-hidden="true"
          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
            isError ? "bg-white text-[#9F1239]" : "bg-[var(--mint)] text-[#062922]"
          }`}
        >
          {isError ? (
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          ) : (
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path ref={checkRef} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </span>
        <span className="whitespace-nowrap">{message}</span>
      </div>
    </div>
  );
}
