"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const COMMANDS = [
  { label: "Dashboard", href: "/" },
  { label: "Customers", href: "/customers" },
  { label: "New customer", href: "/customers/new" },
  { label: "Deals", href: "/deals" },
  { label: "Tasks", href: "/tasks" },
  { label: "Calendar", href: "/calendar" },
  { label: "Activities", href: "/activities" },
  { label: "Attachments", href: "/attachments" },
  { label: "Views", href: "/views" },
  { label: "Reports", href: "/reports" },
  { label: "Search", href: "/search" },
  { label: "Email", href: "/emails" },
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
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filtered = COMMANDS.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase()),
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-24">
      <div className="w-full max-w-md rounded-lg bg-white dark:bg-slate-900 shadow-xl">
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type a command..."
          className="w-full border-b border-slate-200 dark:border-slate-700 px-4 py-3 text-sm outline-none"
        />
        <ul className="max-h-72 overflow-y-auto p-2">
          {filtered.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                onClick={() => setOpen(false)}
                className="block rounded px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                {c.label}
              </Link>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="px-3 py-2 text-sm text-slate-400">No matches.</li>
          )}
        </ul>
      </div>
    </div>
  );
}