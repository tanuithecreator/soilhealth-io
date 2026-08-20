'use client';

import { useEffect, useState } from 'react';
import { useToastStore, type Toast } from '@/stores/toast-store';

const TOAST_COLORS: Record<Toast['type'], { bg: string; border: string; icon: string }> = {
  success: { bg: 'bg-[#10b981]/10', border: 'border-[#10b981]/30', icon: '#10b981' },
  error: { bg: 'bg-[#ef4444]/10', border: 'border-[#ef4444]/30', icon: '#ef4444' },
  warning: { bg: 'bg-[#f59e0b]/10', border: 'border-[#f59e0b]/30', icon: '#f59e0b' },
  info: { bg: 'bg-[#3b82f6]/10', border: 'border-[#3b82f6]/30', icon: '#3b82f6' },
};

const TOAST_ICONS: Record<Toast['type'], React.ReactNode> = {
  success: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="#10b981" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
    </svg>
  ),
  error: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="#ef4444" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
    </svg>
  ),
  warning: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="#f59e0b" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
    </svg>
  ),
  info: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="#3b82f6" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
    </svg>
  ),
};

function ToastItem({ toast }: { toast: Toast }) {
  const { removeToast } = useToastStore();
  const [exiting, setExiting] = useState(false);
  const colors = TOAST_COLORS[toast.type];

  useEffect(() => {
    const dismissTimer = setTimeout(() => {
      setExiting(true);
    }, 4000);

    return () => clearTimeout(dismissTimer);
  }, []);

  useEffect(() => {
    if (exiting) {
      const removeTimer = setTimeout(() => {
        removeToast(toast.id);
      }, 250);
      return () => clearTimeout(removeTimer);
    }
  }, [exiting, removeToast, toast.id]);

  const handleClose = () => {
    setExiting(true);
  };

  return (
    <div
      className={`flex items-start gap-2.5 min-w-[280px] max-w-[380px] rounded-lg border shadow-lg p-3 ${colors.bg} ${colors.border}`}
      style={{
        animation: exiting
          ? 'toast-slide-out 0.25s ease-in forwards'
          : 'toast-slide-in 0.25s ease-out',
      }}
    >
      <div className="shrink-0 mt-0.5">{TOAST_ICONS[toast.type]}</div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-text-primary">{toast.title}</p>
        {toast.message && (
          <p className="text-xs text-text-secondary mt-0.5">{toast.message}</p>
        )}
      </div>
      <button
        onClick={handleClose}
        className="shrink-0 text-text-muted hover:text-text-primary transition-colors"
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts } = useToastStore();

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
