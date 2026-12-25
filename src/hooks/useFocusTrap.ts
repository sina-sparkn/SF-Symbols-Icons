import { useEffect, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

let lastInputWasKeyboard = false;
if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    () => {
      lastInputWasKeyboard = false;
    },
    { capture: true, passive: true }
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Tab" || e.key === "Enter" || e.key === " ") {
        lastInputWasKeyboard = true;
      }
    },
    { capture: true, passive: true }
  );
}

export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  backgroundRef: RefObject<HTMLElement | null>,
  isOpen: boolean
) {
  useEffect(() => {
    if (!isOpen) return;

    const openedByKeyboard = lastInputWasKeyboard;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const background = backgroundRef.current;

    if (background) {
      background.setAttribute("aria-hidden", "true");
      background.setAttribute("inert", "");
    }

    const focusTimer = window.setTimeout(() => {
      const container = containerRef.current;
      if (!container) return;
      if (!openedByKeyboard) {
        // Keep focus inside the modal without visually ringing a button after pointer clicks
        container.focus({ preventScroll: true });
        return;
      }
      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);
      const preferred =
        container.querySelector<HTMLElement>("[data-initial-focus]") ??
        focusables[0];
      preferred?.focus({ preventScroll: true });
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const container = containerRef.current;
      if (!container) return;

      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null && !el.hasAttribute("disabled"));
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || !container.contains(active) || active === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || !container.contains(active) || active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      if (background) {
        background.removeAttribute("aria-hidden");
        background.removeAttribute("inert");
      }
      if (
        openedByKeyboard &&
        lastInputWasKeyboard &&
        previouslyFocused &&
        document.contains(previouslyFocused)
      ) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen, containerRef, backgroundRef]);
}
