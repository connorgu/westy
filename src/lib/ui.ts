import { create } from "zustand";

/** Best-effort haptics (works on supporting mobile browsers). */
export function haptic(pattern: number | number[] = 10) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* no-op */
  }
}

interface ToastState {
  message: string | null;
  show: (m: string) => void;
  clear: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useToast = create<ToastState>((set) => ({
  message: null,
  show: (m) => {
    set({ message: m });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ message: null }), 2200);
  },
  clear: () => set({ message: null }),
}));
