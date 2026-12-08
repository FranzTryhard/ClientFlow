"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SearchIcon } from "@/components/ui/Icons";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  Card,
  EmptyState,
  INPUT_CLASS,
  LoadingRows,
  PageHeader,
} from "@/components/ui/Primitives";
import { searchGlobal } from "@/lib/api";
import { formatCurrency } from "@/types/deal";
import type { SearchResults } from "@/types/search";

function SearchContent() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q") ?? "";

  const [draftQuery, setDraftQuery] = useState(q);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [fetchedQuery, setFetchedQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!q.trim()) {
      queueMicrotask(() => {
        if (active) setDraftQuery(q);
      });
      return () => {
        active = false;
      };
    }
    queueMicrotask(() => {
      if (active) {
        setDraftQuery(q);
        setLoading(true);
        setError(null);
      }
    });
    searchGlobal(q, 15)
      .then((data) => {
        if (active) {
          setResults(data);
          setFetchedQuery(q);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Search failed");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [q]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draftQuery.trim();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  }

  const totalMatches =
    results && fetchedQuery === q
      ? results.customers.length + results.deals.length + results.tasks.length
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Search"
        description={
          q.trim()
            ? `${totalMatches} matching record${totalMatches === 1 ? "" : "s"} for "${q}"`
            : "Search across customers, deals, and tasks."
        }
      />

      <Card className="p-4">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Search by name, company, deal title, or task…"
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>
          <button type="submit" className={BUTTON_PRIMARY_CLASS}>
            Search
          </button>
        </form>
      </Card>

      {error && <AlertBanner message={error} />}

      {!q.trim() ? (
        <Card>
          <EmptyState
            title="Start typing to search"
            description="Find any customer, open deal, or task across your workspace—or press Ctrl+K anywhere."
          />
        </Card>
      ) : loading ? (
        <Card>
          <LoadingRows rows={5} />
        </Card>
      ) : results && fetchedQuery === q ? (
        totalMatches === 0 ? (
          <Card>
            <EmptyState
              title={`No results for "${q}"`}
              description="Try searching with a different keyword, company name, or email address."
            />
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="text-sm font-semibold text-slate-900">Customers</h2>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {results.customers.length}
                </span>
              </div>
              {results.customers.length === 0 ? (
                <p className="p-4 text-xs text-slate-400">No matching customers.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {results.customers.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/customers/${c.id}`}
                        className="block px-4 py-3 transition-colors hover:bg-slate-50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-slate-900">
                            {c.name}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium capitalize text-slate-600">
                            {c.status}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-500">
                          {c.email}
                          {c.company ? ` · ${c.company}` : ""}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="text-sm font-semibold text-slate-900">Deals</h2>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {results.deals.length}
                </span>
              </div>
              {results.deals.length === 0 ? (
                <p className="p-4 text-xs text-slate-400">No matching deals.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {results.deals.map((d) => (
                    <li key={d.id}>
                      <Link
                        href="/deals"
                        className="block px-4 py-3 transition-colors hover:bg-slate-50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-slate-900">
                            {d.title}
                          </span>
                          <span className="text-xs font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(d.amount)}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-500">
                          {d.customer?.name ?? "—"} ·{" "}
                          <span className="capitalize">{d.stage}</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="text-sm font-semibold text-slate-900">Tasks</h2>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {results.tasks.length}
                </span>
              </div>
              {results.tasks.length === 0 ? (
                <p className="p-4 text-xs text-slate-400">No matching tasks.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {results.tasks.map((t) => (
                    <li key={t.id}>
                      <Link
                        href="/tasks"
                        className="block px-4 py-3 transition-colors hover:bg-slate-50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-slate-900">
                            {t.title}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium capitalize ${
                              t.status === "done"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {t.status}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-500">
                          {t.customer ? t.customer.name : "General task"}
                          {t.due_date ? ` · Due ${t.due_date}` : ""}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )
      ) : null}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <LoadingRows rows={5} />
        </Card>
      }
    >
      <SearchContent />
    </Suspense>
  );
}