"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CloseIcon,
  InfoIcon,
} from "@/components/ui/Icons";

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

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((message: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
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
        return "border-emerald-200 bg-white text-slate-900 [&_.toast-icon]:text-emerald-600";
      case "error":
        return "border-rose-200 bg-white text-slate-900 [&_.toast-icon]:text-rose-600";
      default:
        return "border-slate-200 bg-white text-slate-900 [&_.toast-icon]:text-blue-600";
    }
  };

  const renderIcon = (kind: Toast["kind"]) => {
    switch (kind) {
      case "success":
        return <CheckCircleIcon className="toast-icon h-4 w-4 shrink-0" />;
      case "error":
        return <AlertCircleIcon className="toast-icon h-4 w-4 shrink-0" />;
      default:
        return <InfoIcon className="toast-icon h-4 w-4 shrink-0" />;
    }
  };

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 z-[9999] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`animate-cf-slide-right pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg transition-shadow hover:shadow-xl ${kindStyles(t.kind)}`}
          >
            <div className="flex items-center gap-2.5">
              {renderIcon(t.kind)}
              <span>{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <CloseIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
