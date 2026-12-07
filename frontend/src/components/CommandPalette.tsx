"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SearchIcon } from "@/components/ui/Icons";

const COMMANDS = [
  { label: "Overview", group: "Core", href: "/" },
  { label: "Customers", group: "Core", href: "/customers" },
  { label: "New Customer", group: "Actions", href: "/customers/new" },
  { label: "Deals Pipeline", group: "Core", href: "/deals" },
  { label: "Tasks", group: "Core", href: "/tasks" },
  { label: "Reports", group: "Core", href: "/reports" },
  { label: "Activity Log", group: "Workspace", href: "/activities" },
  { label: "Calendar", group: "Workspace", href: "/calendar" },
  { label: "Saved Views", group: "Workspace", href: "/views" },
  { label: "Send Email", group: "Workspace", href: "/emails" },
  { label: "Import Customers (CSV)", group: "Workspace", href: "/import" },
  { label: "Attachments", group: "Workspace", href: "/attachments" },
  { label: "Search", group: "Workspace", href: "/search" },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    }
    function onOpenEvent() {
      setOpen(true);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("cf:open-command-palette", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("cf:open-command-palette", onOpenEvent);
    };
  }, []);

  const filtered = COMMANDS.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase()),
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-24 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative border-b border-slate-200">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or action…"
            className="w-full bg-white py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
        </div>
        <ul className="max-h-72 overflow-y-auto p-2">
          {filtered.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                onClick={() => {
                  setOpen(false);
                  setQuery("");
                }}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              >
                <span className="font-medium">{c.label}</span>
                <span className="text-xs text-slate-400">{c.group}</span>
              </Link>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="px-3 py-4 text-center text-sm text-slate-400">
              No matching pages.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
