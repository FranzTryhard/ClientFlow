"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BarChartIcon,
  BriefcaseIcon,
  CheckSquareIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { RevealOnScroll } from "@/components/ui/Motion";
import {
  AlertBanner,
  BUTTON_SECONDARY_CLASS,
  Card,
  EmptyState,
  LoadingRows,
  PageHeader,
  StatCard,
} from "@/components/ui/Primitives";
import {
  getConversionReport,
  getCustomersReport,
  getPipelineReport,
  getRevenueByMonthReport,
  getTasksReport,
} from "@/lib/api";
import { formatCurrency } from "@/types/deal";
import type {
  ConversionReport,
  CustomersReport,
  PipelineReport,
  RevenueByMonthReport,
  TasksReport,
} from "@/types/report";

const STAGE_BAR_COLORS: Record<string, string> = {
  qualified: "bg-slate-400",
  proposal: "bg-blue-600",
  negotiation: "bg-amber-500",
  won: "bg-emerald-600",
  lost: "bg-rose-400",
};

const CUSTOMER_STATUS_COLORS: Record<string, { bar: string; dot: string }> = {
  active: { bar: "bg-emerald-500", dot: "bg-emerald-500" },
  lead: { bar: "bg-amber-500", dot: "bg-amber-500" },
  inactive: { bar: "bg-slate-400", dot: "bg-slate-400" },
};

export default function ReportsPage() {
  const [pipeline, setPipeline] = useState<PipelineReport | null>(null);
  const [conversion, setConversion] = useState<ConversionReport | null>(null);
  const [revenue, setRevenue] = useState<RevenueByMonthReport | null>(null);
  const [tasks, setTasks] = useState<TasksReport | null>(null);
  const [customers, setCustomers] = useState<CustomersReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      getPipelineReport(),
      getConversionReport(),
      getRevenueByMonthReport(12),
      getTasksReport(),
      getCustomersReport(),
    ])
      .then(([p, c, r, t, cu]) => {
        if (!active) return;
        setPipeline(p);
        setConversion(c);
        setRevenue(r);
        setTasks(t);
        setCustomers(cu);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load reports",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const maxStageAmount = pipeline
    ? Math.max(...pipeline.stages.map((s) => s.total_amount), 1)
    : 1;
  const maxMonthAmount = revenue
    ? Math.max(...revenue.items.map((m) => m.amount), 1)
    : 1;
  const totalWonRevenue = revenue
    ? revenue.items.reduce((sum, item) => sum + item.amount, 0)
    : 0;
  const taskCompletionPct =
    tasks && tasks.total > 0 ? Math.round((tasks.done / tasks.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Live performance metrics across sales pipeline, revenue, tasks, and customers."
        actions={
          <div className="flex items-center gap-2">
            <Link href="/deals" className={BUTTON_SECONDARY_CLASS}>
              Open Pipeline
            </Link>
            <Link href="/customers" className={BUTTON_SECONDARY_CLASS}>
              View Customers
            </Link>
          </div>
        }
      />

      {error && <AlertBanner message={error} />}

      {loading ? (
        <Card>
          <LoadingRows rows={5} />
        </Card>
      ) : (
        <>
          {conversion && (
            <RevealOnScroll delayMs={40}>
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Total Deals"
                  value={conversion.total}
                  hint="Across all pipeline stages"
                  href="/deals"
                  icon={<BriefcaseIcon className="h-4 w-4" />}
                />
                <StatCard
                  label="Deals Won"
                  value={conversion.won}
                  hint={`${conversion.lost} closed lost`}
                  tone="success"
                  href="/deals?stage=won"
                  icon={<CheckSquareIcon className="h-4 w-4" />}
                />
                <StatCard
                  label="Win Rate"
                  value={`${(conversion.win_rate * 100).toFixed(1)}%`}
                  hint="Won out of total deals"
                  icon={<BarChartIcon className="h-4 w-4" />}
                />
                <StatCard
                  label="Pipeline Volume"
                  value={formatCurrency(pipeline?.total_amount ?? 0)}
                  hint={`${pipeline?.total_count ?? 0} total deals`}
                  href="/deals"
                  icon={<UsersIcon className="h-4 w-4" />}
                />
              </section>
            </RevealOnScroll>
          )}

          <RevealOnScroll delayMs={90}>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {pipeline && (
              <Card className="p-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Pipeline by Stage
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Click any stage to filter the Deals board
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {pipeline.total_count} deals ·{" "}
                    {formatCurrency(pipeline.total_amount)}
                  </span>
                </div>
                {pipeline.stages.length === 0 ? (
                  <EmptyState title="No deals in pipeline" />
                ) : (
                  <div className="mt-4 space-y-3">
                    {pipeline.stages.map((s) => {
                      const pct =
                        pipeline.total_amount > 0
                          ? Math.round((s.total_amount / pipeline.total_amount) * 100)
                          : 0;
                      const barColor =
                        STAGE_BAR_COLORS[s.stage] ?? "bg-blue-600";
                      return (
                        <Link
                          key={s.stage}
                          href={`/deals?stage=${encodeURIComponent(s.stage)}`}
                          className="group block rounded-lg p-2 -mx-2 transition-colors hover:bg-slate-50"
                        >
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium capitalize text-slate-800 group-hover:text-blue-600">
                              {s.stage}
                            </span>
                            <span className="text-xs text-slate-500 tabular-nums">
                              {s.count} {s.count === 1 ? "deal" : "deals"} ·{" "}
                              <strong className="font-semibold text-slate-800">
                                {formatCurrency(s.total_amount)}
                              </strong>{" "}
                              ({pct}%)
                            </span>
                          </div>
                          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`animate-cf-grow-x h-full rounded-full transition-all ${barColor}`}
                              style={{
                                width: `${Math.max(
                                  s.total_amount > 0 ? 4 : 0,
                                  (s.total_amount / maxStageAmount) * 100,
                                )}%`,
                              }}
                            />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </Card>
            )}

            {revenue && (
              <Card className="p-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Won Revenue by Month
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Total closed won: {formatCurrency(totalWonRevenue)}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500">
                    Last {revenue.months} months
                  </span>
                </div>
                {revenue.items.length === 0 ? (
                  <EmptyState
                    title="No won deals in range"
                    description="Closed-won deals with expected close dates will populate monthly revenue."
                  />
                ) : (
                  <div className="mt-5">
                    <div className="flex h-48 items-end gap-3 border-b border-slate-200 px-2 pb-2">
                      {revenue.items.map((m, idx) => {
                        const heightPct = Math.max(
                          m.amount > 0 ? 12 : 4,
                          Math.round((m.amount / maxMonthAmount) * 100),
                        );
                        return (
                          <div
                            key={m.month}
                            className="group flex flex-1 flex-col items-center justify-end h-full"
                          >
                            <span className="mb-1.5 text-[11px] font-semibold text-slate-700 tabular-nums transition-transform duration-150 group-hover:-translate-y-0.5">
                              {formatCurrency(m.amount)}
                            </span>
                            <div
                              className="animate-cf-grow-y w-full max-w-[56px] rounded-t-lg bg-emerald-500 transition-colors group-hover:bg-emerald-600"
                              style={{
                                height: `${heightPct}%`,
                                animationDelay: `${idx * 60}ms`,
                              }}
                              title={`${m.month}: ${formatCurrency(m.amount)}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex gap-3 px-2">
                      {revenue.items.map((m) => (
                        <div
                          key={m.month}
                          className="flex-1 text-center text-[11px] font-medium text-slate-500 tabular-nums"
                        >
                          {m.month}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            )}
          </div>
          </RevealOnScroll>

          <RevealOnScroll delayMs={140}>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {tasks && (
              <Card className="p-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Task Health
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {taskCompletionPct}% completion rate
                    </p>
                  </div>
                  <Link
                    href="/tasks"
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Open Tasks →
                  </Link>
                </div>
                <div className="mt-4">
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="animate-cf-grow-x h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${taskCompletionPct}%` }}
                    />
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Total</div>
                    <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                      {tasks.total}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Pending</div>
                    <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                      {tasks.pending}
                    </div>
                  </div>
                  <div className="rounded-lg bg-emerald-50/70 p-3">
                    <div className="text-xs text-emerald-700">Completed</div>
                    <div className="mt-1 text-xl font-semibold text-emerald-700 tabular-nums">
                      {tasks.done}
                    </div>
                  </div>
                  <div
                    className={`rounded-lg p-3 ${
                      tasks.overdue > 0 ? "bg-rose-50/80" : "bg-slate-50"
                    }`}
                  >
                    <div
                      className={`text-xs ${
                        tasks.overdue > 0 ? "text-rose-700" : "text-slate-500"
                      }`}
                    >
                      Overdue
                    </div>
                    <div
                      className={`mt-1 text-xl font-semibold tabular-nums ${
                        tasks.overdue > 0 ? "text-rose-600" : "text-slate-900"
                      }`}
                    >
                      {tasks.overdue}
                    </div>
                  </div>
                </div>
              </Card>
            )}

            {customers && (
              <Card className="p-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Customers by Status
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Click a status to filter customers
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    Total: {customers.total}
                  </span>
                </div>

                {customers.total > 0 && (
                  <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100">
                    {Object.entries(customers.by_status).map(([status, count]) => {
                      const pct = (count / customers.total) * 100;
                      const style =
                        CUSTOMER_STATUS_COLORS[status]?.bar ?? "bg-blue-500";
                      return (
                        <div
                          key={status}
                          className={style}
                          style={{ width: `${pct}%` }}
                          title={`${status}: ${count}`}
                        />
                      );
                    })}
                  </div>
                )}

                <div className="mt-4 divide-y divide-slate-100">
                  {Object.entries(customers.by_status).map(([status, count]) => {
                    const pct =
                      customers.total > 0
                        ? Math.round((count / customers.total) * 100)
                        : 0;
                    const dotColor =
                      CUSTOMER_STATUS_COLORS[status]?.dot ?? "bg-blue-500";
                    return (
                      <Link
                        key={status}
                        href={`/customers?status=${encodeURIComponent(status)}`}
                        className="flex items-center justify-between py-2.5 text-sm transition-colors hover:text-blue-600"
                      >
                        <span className="flex items-center gap-2 font-medium capitalize text-slate-700">
                          <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
                          {status}
                        </span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {count}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            ({pct}%)
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </Card>
            )}
          </div>
          </RevealOnScroll>
        </>
      )}
    </div>
  );
}
