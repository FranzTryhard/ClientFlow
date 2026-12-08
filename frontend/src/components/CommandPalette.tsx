"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BriefcaseIcon,
  CheckSquareIcon,
  MessageSquareIcon,
  SearchIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { searchGlobal } from "@/lib/api";
import { useAuthToken } from "@/lib/auth-state";
import { formatCurrency } from "@/types/deal";
import type { SearchResults } from "@/types/search";

const COMMANDS = [
  { label: "Log Customer Interaction", group: "Quick Action", action: "interaction" as const },
  { label: "New Customer", group: "Quick Action", href: "/customers/new" },
  { label: "Overview", group: "Core", href: "/" },
  { label: "Customers", group: "Core", href: "/customers" },
  { label: "Deals Pipeline", group: "Core", href: "/deals" },
  { label: "Tasks", group: "Core", href: "/tasks" },
  { label: "Reports", group: "Core", href: "/reports" },
  { label: "Activity Log", group: "Workspace", href: "/activities" },
  { label: "Calendar", group: "Workspace", href: "/calendar" },
  { label: "Saved Views", group: "Workspace", href: "/views" },
  { label: "Send Email", group: "Workspace", href: "/emails" },
  { label: "Import Customers (CSV)", group: "Workspace", href: "/import" },
  { label: "Attachments", group: "Workspace", href: "/attachments" },
  { label: "Trash / Restore", group: "Workspace", href: "/trash" },
  { label: "Account Settings", group: "Workspace", href: "/settings" },
  { label: "Search", group: "Workspace", href: "/search" },
];

export function CommandPalette() {
  const router = useRouter();
  const token = useAuthToken();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [searching, setSearching] = useState(false);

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

  useEffect(() => {
    const q = query.trim();
    if (!open || !token || q.length < 2) {
      queueMicrotask(() => {
        setResults(null);
        setSearching(false);
      });
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      if (active) setSearching(true);
      searchGlobal(q, 5)
        .then((res) => {
          if (active) setResults(res);
        })
        .catch(() => {
          if (active) setResults(null);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, query, token]);

  const filtered = COMMANDS.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase()),
  );

  function closeAndReset() {
    setOpen(false);
    setQuery("");
    setResults(null);
  }

  if (!open) return null;

  const hasLiveResults =
    results &&
    (results.customers.length > 0 ||
      results.deals.length > 0 ||
      results.tasks.length > 0);

  return (
    <div
      className="animate-cf-fade-in fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-20 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={closeAndReset}
    >
      <div
        className="animate-cf-scale-in w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative border-b border-slate-200">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim() && filtered.length === 0) {
                router.push(`/search?q=${encodeURIComponent(query.trim())}`);
                closeAndReset();
              }
            }}
            placeholder="Search customers, deals, tasks, or jump to a page…"
            className="w-full bg-white py-3.5 pl-10 pr-16 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
            ESC
          </kbd>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {searching && (
            <div className="px-3 py-2 text-xs text-slate-400">
              Searching records…
            </div>
          )}

          {hasLiveResults && (
            <div className="mb-2 space-y-2 border-b border-slate-100 pb-2">
              {results.customers.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Customers
                  </div>
                  <ul>
                    {results.customers.map((c) => (
                      <li key={`cust-${c.id}`}>
                        <Link
                          href={`/customers/${c.id}`}
                          onClick={closeAndReset}
                          className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <UsersIcon className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                            <span className="truncate font-medium">{c.name}</span>
                          </span>
                          <span className="truncate text-xs text-slate-400">
                            {c.company ?? c.email}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.deals.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Deals
                  </div>
                  <ul>
                    {results.deals.map((d) => (
                      <li key={`deal-${d.id}`}>
                        <Link
                          href="/deals"
                          onClick={closeAndReset}
                          className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <BriefcaseIcon className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span className="truncate font-medium">{d.title}</span>
                          </span>
                          <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">
                            {formatCurrency(d.amount)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.tasks.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Tasks
                  </div>
                  <ul>
                    {results.tasks.map((t) => (
                      <li key={`task-${t.id}`}>
                        <Link
                          href="/tasks"
                          onClick={closeAndReset}
                          className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <CheckSquareIcon className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span className="truncate font-medium">{t.title}</span>
                          </span>
                          <span className="shrink-0 text-xs capitalize text-slate-400">
                            {t.status}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <ul>
            {filtered.map((c) => (
              <li key={c.label}>
                {"action" in c && c.action === "interaction" ? (
                  <button
                    type="button"
                    onClick={() => {
                      closeAndReset();
                      window.dispatchEvent(new Event("cf:open-quick-interaction"));
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <MessageSquareIcon className="h-3.5 w-3.5 text-blue-600" />
                      {c.label}
                    </span>
                    <span className="text-xs text-slate-400">{c.group}</span>
                  </button>
                ) : (
                  <Link
                    href={c.href!}
                    onClick={closeAndReset}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <span className="font-medium">{c.label}</span>
                    <span className="text-xs text-slate-400">{c.group}</span>
                  </Link>
                )}
              </li>
            ))}
            {filtered.length === 0 && !hasLiveResults && !searching && (
              <li className="px-3 py-4 text-center text-sm text-slate-400">
                No matching pages or records.
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
