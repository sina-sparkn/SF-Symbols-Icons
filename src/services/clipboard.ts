export type ClipboardResult = {
  ok: boolean;
  error?: string;
};

export async function copyToClipboard(text: string): Promise<ClipboardResult> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    }
  } catch (err) {
    // Try textarea fallback below before returning error
    if (typeof document === "undefined") {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Clipboard unavailable",
      };
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok ? { ok: true } : { ok: false, error: "Clipboard unavailable" };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Clipboard unavailable",
    };
  }
}
