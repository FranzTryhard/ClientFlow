"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { getDashboardSummary } from "@/lib/api";
import type { DashboardSummary } from "@/types/dashboard";

const STAGE_LABELS: Record<string, string> = {
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

const STAGE_COLORS: Record<string, string> = {
  qualified: "bg-slate-400",
  proposal: "bg-blue-500",
  negotiation: "bg-amber-500",
  won: "bg-emerald-500",
  lost: "bg-rose-400",
};

export function DashboardView() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await getDashboardSummary();
        if (active) setData(res);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load dashboard");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    const interval = setInterval(load, 60000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (loading) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">Loading dashboard…</p>;
  }
  if (error) {
    return <p className="rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>;
  }
  if (!data) return null;

  const maxStageCount = Math.max(
    1,
    ...Object.values(data.deals.by_stage),
  );

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Overview</h1>
        <div className="flex gap-2">
          <Link
            href="/customers/new"
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            New Customer
          </Link>
          <Link
            href="/deals"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            New Deal
          </Link>
          <Link
            href="/tasks"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            New Task
          </Link>
        </div>
      </header>

      {/* KPI cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard label="Customers" value={data.customers.total} />
        <KpiCard label="Open Deal Value" value={`$${Number(data.deals.open_value).toLocaleString(undefined, { minimumFractionDigits: 2 })}`} />
        <KpiCard label="Pending Tasks" value={data.tasks.pending} />
        <KpiCard
          label="Overdue Tasks"
          value={data.tasks.overdue}
          accent={data.tasks.overdue > 0 ? "text-rose-600" : undefined}
        />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pipeline funnel */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Sales Pipeline</h2>
          <ul className="space-y-2">
            {Object.entries(data.deals.by_stage).map(([stage, count]) => (
              <li key={stage} className="flex items-center gap-3">
                <span className="w-24 text-xs font-medium text-slate-600 dark:text-slate-400">
                  {STAGE_LABELS[stage] ?? stage}
                </span>
                <div className="flex-1 h-5 rounded bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full ${STAGE_COLORS[stage] ?? "bg-slate-400"}`}
                    style={{ width: `${(count / maxStageCount) * 100}%` }}
                  />
                </div>
                <span className="w-8 text-right text-xs font-medium text-slate-700 dark:text-slate-300">{count}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {data.deals.open_count} open · {data.deals.won_count} won · {data.deals.lost_count} lost
          </p>
        </div>

        {/* Recent deals */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Recent Deals</h2>
          {data.recent_deals.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No deals yet.</p>
          ) : (
            <ul className="space-y-2">
              {data.recent_deals.map((deal) => (
                <li key={deal.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{deal.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {deal.customer_name ?? "—"} · {deal.stage}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    ${Number(deal.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Recent activity */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Recent Activity</h2>
        {data.recent_activity.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No activity yet.</p>
        ) : (
          <ul className="space-y-2">
            {data.recent_activity.map((item) => (
              <li key={item.id} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                  {item.interaction_type}
                </span>
                <div>
                  <p className="text-slate-900 dark:text-slate-100">{item.summary}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.customer_name ?? "—"} · {new Date(item.occurred_at).toLocaleString()}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function KpiCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${accent ?? "text-slate-900 dark:text-slate-100"}`}>
        {value}
      </p>
    </div>
  );
}