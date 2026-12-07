"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  Card,
  EmptyState,
  LoadingRows,
  PageHeader,
  StatCard,
} from "@/components/ui/Primitives";
import { getDashboardSummary } from "@/lib/api";
import type { DashboardSummary } from "@/types/dashboard";
import { formatCurrency } from "@/types/deal";

const STAGE_META: Record<
  string,
  { label: string; bar: string; badge: string }
> = {
  qualified: {
    label: "Qualified",
    bar: "bg-slate-400",
    badge: "bg-slate-100 text-slate-700 ring-slate-500/20",
  },
  proposal: {
    label: "Proposal",
    bar: "bg-blue-600",
    badge: "bg-blue-50 text-blue-700 ring-blue-600/20",
  },
  negotiation: {
    label: "Negotiation",
    bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 ring-amber-600/20",
  },
  won: {
    label: "Won",
    bar: "bg-emerald-600",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  },
  lost: {
    label: "Lost",
    bar: "bg-rose-400",
    badge: "bg-rose-50 text-rose-700 ring-rose-600/20",
  },
};

const INTERACTION_BADGE: Record<string, string> = {
  note: "bg-slate-100 text-slate-700 ring-slate-500/20",
  call: "bg-blue-50 text-blue-700 ring-blue-600/20",
  email: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  meeting: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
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
        if (active) {
          setData(res);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load dashboard",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    const interval = setInterval(() => {
      void load();
    }, 60000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          description="Real-time snapshot across customers, deals, tasks, and activity."
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="h-3 w-24 rounded bg-slate-200" />
              <div className="mt-3 h-7 w-20 rounded bg-slate-100" />
            </div>
          ))}
        </div>
        <Card>
          <LoadingRows rows={4} />
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="Overview" />
        <AlertBanner message={error} />
      </div>
    );
  }

  if (!data) return null;

  const maxStageCount = Math.max(1, ...Object.values(data.deals.by_stage));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Real-time snapshot across customers, deals, tasks, and activity."
        actions={
          <>
            <Link href="/deals" className={BUTTON_SECONDARY_CLASS}>
              View Pipeline
            </Link>
            <Link href="/tasks" className={BUTTON_SECONDARY_CLASS}>
              View Tasks
            </Link>
            <Link href="/customers/new" className={BUTTON_PRIMARY_CLASS}>
              New Customer
            </Link>
          </>
        }
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Customers"
          value={data.customers.total}
          hint={`${data.customers.by_status.active} active · ${data.customers.by_status.lead} leads`}
        />
        <StatCard
          label="Open Pipeline"
          value={formatCurrency(data.deals.open_value)}
          hint={`${data.deals.open_count} active deals`}
        />
        <StatCard
          label="Pending Tasks"
          value={data.tasks.pending}
          hint={`${data.tasks.done} completed`}
        />
        <StatCard
          label="Overdue Tasks"
          value={data.tasks.overdue}
          tone={data.tasks.overdue > 0 ? "danger" : "default"}
          hint={
            data.tasks.overdue > 0
              ? "Needs attention"
              : "All scheduled tasks on track"
          }
        />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Sales Pipeline
            </h2>
            <Link
              href="/deals"
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Open board
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {Object.entries(data.deals.by_stage).map(([stage, count]) => {
              const meta = STAGE_META[stage] ?? {
                label: stage,
                bar: "bg-slate-400",
                badge: "bg-slate-100 text-slate-700 ring-slate-500/20",
              };
              return (
                <li key={stage} className="flex items-center gap-3">
                  <span className="w-24 text-xs font-medium text-slate-600">
                    {meta.label}
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${meta.bar}`}
                      style={{ width: `${(count / maxStageCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-xs font-semibold text-slate-700 tabular-nums">
                    {count}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500 tabular-nums">
            {data.deals.open_count} open · {data.deals.won_count} won ·{" "}
            {data.deals.lost_count} lost
          </p>
        </Card>

        <Card className="flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Deals
            </h2>
            <Link
              href="/deals"
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              All deals
            </Link>
          </div>
          {data.recent_deals.length === 0 ? (
            <EmptyState
              title="No deals yet"
              description="Create a deal from the pipeline board or a customer profile."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recent_deals.map((deal) => {
                const meta = STAGE_META[deal.stage] ?? {
                  label: deal.stage,
                  badge: "bg-slate-100 text-slate-700 ring-slate-500/20",
                };
                return (
                  <li
                    key={deal.id}
                    className="flex items-center justify-between gap-4 px-5 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {deal.title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {deal.customer_name ?? "—"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(deal.amount)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>

      <Card>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Recent Customer Activity
          </h2>
          <Link
            href="/activities"
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            Activity log
          </Link>
        </div>
        {data.recent_activity.length === 0 ? (
          <EmptyState
            title="No customer activity yet"
            description="Notes, calls, emails, and meetings logged on a customer profile will appear here."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.recent_activity.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-1 px-5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${
                      INTERACTION_BADGE[item.interaction_type] ??
                      "bg-slate-100 text-slate-700 ring-slate-500/20"
                    }`}
                  >
                    {item.interaction_type}
                  </span>
                  <div>
                    <p className="font-medium text-slate-900">{item.summary}</p>
                    <p className="text-xs text-slate-500">
                      <Link
                        href={`/customers/${item.customer_id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {item.customer_name ?? `Customer #${item.customer_id}`}
                      </Link>
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                  {new Date(item.occurred_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
