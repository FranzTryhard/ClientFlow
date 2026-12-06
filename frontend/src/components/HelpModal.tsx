"use client";

import { useEffect, useState } from "react";

const SHORTCUTS = [
  { keys: "Ctrl/Cmd + K", desc: "Open command palette" },
  { keys: "?", desc: "Show this help" },
  { keys: "Esc", desc: "Close modals" },
];

export function HelpModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.key === "?") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xl dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Keyboard shortcuts</h2>
          <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-900">
            ✕
          </button>
        </div>
        <ul className="space-y-2">
          {SHORTCUTS.map((s) => (
            <li key={s.keys} className="flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-400">{s.desc}</span>
              <kbd className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono dark:bg-slate-800">
                {s.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}