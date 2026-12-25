import { useEffect } from "react";

type ShortcutHandlers = {
  isInspectorOpen: boolean;
  canStepInspector: boolean;
  onFocusSearch: () => void;
  onCloseInspector: () => void;
  onStepInspector: (delta: -1 | 1) => void;
};

export function useKeyboardShortcuts({
  isInspectorOpen,
  canStepInspector,
  onFocusSearch,
  onCloseInspector,
  onStepInspector,
}: ShortcutHandlers) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (e.key === "/" && !inField && !isInspectorOpen) {
        e.preventDefault();
        onFocusSearch();
      } else if (e.key === "Escape" && isInspectorOpen) {
        // Ignore if a nested dialog/popover already handled Escape
        if (!e.defaultPrevented) {
          onCloseInspector();
        }
      } else if (
        isInspectorOpen &&
        canStepInspector &&
        !inField &&
        (e.key === "ArrowRight" || e.key === "ArrowLeft")
      ) {
        e.preventDefault();
        onStepInspector(e.key === "ArrowRight" ? 1 : -1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isInspectorOpen,
    canStepInspector,
    onFocusSearch,
    onCloseInspector,
    onStepInspector,
  ]);
}
