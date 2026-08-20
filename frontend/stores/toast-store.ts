import { create } from 'zustand';

// ── State ──

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

interface ToastState {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
}

// ── Store ──

const MAX_TOASTS = 3;

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],

  addToast: (toast) =>
    set((state) => {
      const newToast: Toast = { ...toast, id: crypto.randomUUID() };
      const updated = [...state.toasts, newToast];
      // Keep only the newest MAX_TOASTS
      return { toasts: updated.slice(-MAX_TOASTS) };
    }),

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
