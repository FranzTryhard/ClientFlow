"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

type Toast = { id: number; message: string; kind: "success" | "error" | "info" };

interface ToastContextValue {
  show: (message: string, kind?: Toast["kind"]) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) return { show: () => {} };
  return ctx;
}

export function ToasterProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((message: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ message: string; kind: Toast["kind"] }>).detail;
      if (detail?.message) show(detail.message, detail.kind ?? "success");
    };
    window.addEventListener("crm:toast", handler);
    return () => window.removeEventListener("crm:toast", handler);
  }, [show]);

  const kindStyles = (kind: Toast["kind"]) => {
    switch (kind) {
      case "success":
        return "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container border-light-success/30 dark:border-dark-success/30";
      case "error":
        return "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border-light-error/30 dark:border-dark-error/30";
      default:
        return "bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant";
    }
  };

  const kindIcon = (kind: Toast["kind"]) => {
    switch (kind) {
      case "success":
        return "✓";
      case "error":
        return "✕";
      default:
        return "ℹ";
    }
  };

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[9999] space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-3 rounded-xl border px-5 py-3 text-sm font-semibold shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-4 duration-300 ${kindStyles(t.kind)}`}
            role="status"
            aria-live="polite"
          >
            <span className="text-lg leading-none">{kindIcon(t.kind)}</span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
