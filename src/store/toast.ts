import { create } from "zustand";

type ToastState = {
  message: string;
  isError: boolean;
  visible: boolean;
  id: number;
  show: (message: string, isError?: boolean) => void;
  hide: () => void;
};

let hideTimer: number | null = null;

export const useToastStore = create<ToastState>((set) => ({
  message: "",
  isError: false,
  visible: false,
  id: 0,
  show: (message, isError = false) => {
    if (hideTimer !== null && typeof window !== "undefined") {
      window.clearTimeout(hideTimer);
    }
    set({ message, isError, visible: true, id: Date.now() });
    if (typeof window !== "undefined") {
      hideTimer = window.setTimeout(() => {
        set((s) => ({ ...s, visible: false }));
      }, 2100);
    }
  },
  hide: () => {
    if (hideTimer !== null && typeof window !== "undefined") {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    set((s) => ({ ...s, visible: false }));
  },
}));
