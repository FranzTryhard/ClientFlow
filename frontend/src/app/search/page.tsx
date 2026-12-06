"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { searchGlobal } from "@/lib/api";
import type { SearchResults } from "@/types/search";

function SearchContent() {
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const [results, setResults] = useState<SearchResults | null>(null);
  const [fetchedQuery, setFetchedQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!q.trim()) {
      return;
    }
    let active = true;
    queueMicrotask(() => {
      if (active) {
        setLoading(true);
        setError(null);
      }
    });
    searchGlobal(q)
      .then((data) => {
        if (active) {
          setResults(data);
          setFetchedQuery(q);
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Search failed");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [q]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Search</h1>
      {q.trim() ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Results for &ldquo;{q}&rdquo;</p>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">Enter a query in the search bar.</p>
      )}

      {loading && <p className="text-sm text-slate-500 dark:text-slate-400">Searching...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {results && fetchedQuery === q && (
        <div className="grid gap-6 md:grid-cols-3">
          <section className="space-y-3">
            <h2 className="text-lg font-medium">Customers</h2>
            {results.customers.length === 0 ? (
              <p className="text-sm text-slate-400">No matches.</p>
            ) : (
              <ul className="space-y-2">
                {results.customers.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/customers/${c.id}`}
                      className="block rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 hover:border-blue-300"
                    >
                      <div className="font-medium">{c.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {c.email}
                        {c.company ? ` - ${c.company}` : ""}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-medium">Deals</h2>
            {results.deals.length === 0 ? (
              <p className="text-sm text-slate-400">No matches.</p>
            ) : (
              <ul className="space-y-2">
                {results.deals.map((d) => (
                  <li key={d.id}>
                    <Link
                      href={`/deals`}
                      className="block rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 hover:border-blue-300"
                    >
                      <div className="font-medium">{d.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {d.customer?.name ?? "—"} - {d.stage}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-medium">Tasks</h2>
            {results.tasks.length === 0 ? (
              <p className="text-sm text-slate-400">No matches.</p>
            ) : (
              <ul className="space-y-2">
                {results.tasks.map((t) => (
                  <li key={t.id}>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
                      <div className="font-medium">{t.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t.status}
                        {t.customer ? ` - ${t.customer.name}` : ""}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500 dark:text-slate-400">Loading search...</p>}>
      <SearchContent />
    </Suspense>
  );
}