import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

const SHOW_AFTER_PX = 360;

export function BackToTop({ hidden = false }: { hidden?: boolean }) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setVisible(scrollTop > SHOW_AFTER_PX && maxScroll > SHOW_AFTER_PX);
    };

    const scheduleUpdate = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  const isShown = visible && !hidden;

  useEffect(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduceMotion) {
      gsap.set(btn, {
        autoAlpha: isShown ? 1 : 0,
        scale: 1,
        pointerEvents: isShown ? "auto" : "none",
      });
      return;
    }

    gsap.to(btn, {
      autoAlpha: isShown ? 1 : 0,
      scale: isShown ? 1 : 0.88,
      duration: 0.24,
      ease: "power2.out",
      overwrite: "auto",
      onStart: () => {
        if (isShown) btn.style.pointerEvents = "auto";
      },
      onComplete: () => {
        if (!isShown) btn.style.pointerEvents = "none";
      },
    });
    return () => {
      gsap.killTweensOf(btn);
    };
  }, [isShown]);

  const handleClick = () => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label="Back to top"
      aria-hidden={!isShown}
      tabIndex={isShown ? 0 : -1}
      onClick={handleClick}
      style={{ opacity: 0, visibility: "hidden", pointerEvents: "none" }}
      className="group fixed bottom-5 right-5 z-30 w-11 h-11 rounded-full bg-[var(--surface)] border border-[var(--line)] shadow-[0_10px_28px_-10px_rgba(11,26,23,0.32)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--line-strong)] hover:text-[var(--accent)] active:scale-95 transition-colors"
    >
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
