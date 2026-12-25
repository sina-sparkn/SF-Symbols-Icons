import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Prevent buttons, links, and clickable cards from staying focused after pointer clicks
// (desktop, tablet, and mobile), while preserving focus for keyboard navigation.
if (typeof window !== "undefined") {
  let lastInputWasPointer = false;
  window.addEventListener(
    "pointerdown",
    () => {
      lastInputWasPointer = true;
    },
    { capture: true, passive: true }
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Tab" || e.key === "Enter" || e.key === " ") {
        lastInputWasPointer = false;
      }
    },
    { capture: true, passive: true }
  );
  window.addEventListener("click", (e) => {
    // Keyboard-triggered click events have detail === 0
    if (!lastInputWasPointer && e.detail === 0) return;
    const target = e.target as HTMLElement | null;
    const clickable = target?.closest<HTMLElement>(
      'button, a, [role="button"], [role="switch"], [role="tab"], summary'
    );
    if (!clickable) return;
    window.requestAnimationFrame(() => {
      if (document.activeElement === clickable) {
        clickable.blur();
      }
    });
  });
}

if (
  import.meta.env.PROD &&
  typeof navigator !== "undefined" &&
  "serviceWorker" in navigator
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Service worker registration is optional enhancement
    });
  });
}
