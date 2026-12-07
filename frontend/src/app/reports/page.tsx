"use client";

import { useEffect, useState } from "react";
import {
  AlertBanner,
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Live performance metrics across sales pipeline, revenue, tasks, and customers."
      />

      {error && <AlertBanner message={error} />}

      {loading ? (
        <Card>
          <LoadingRows rows={5} />
        </Card>
      ) : (
        <>
          {conversion && (
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Total Deals" value={conversion.total} />
              <StatCard
                label="Deals Won"
                value={conversion.won}
                tone="success"
              />
              <StatCard
                label="Win Rate"
                value={`${(conversion.win_rate * 100).toFixed(1)}%`}
              />
              <StatCard
                label="Pipeline Volume"
                value={formatCurrency(pipeline?.total_amount ?? 0)}
              />
            </section>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {pipeline && (
              <Card className="p-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Pipeline by Stage
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {pipeline.total_count} deals ·{" "}
                    {formatCurrency(pipeline.total_amount)}
                  </span>
                </div>
                {pipeline.stages.length === 0 ? (
                  <EmptyState title="No deals in pipeline" />
                ) : (
                  <div className="mt-4 space-y-3.5">
                    {pipeline.stages.map((s) => (
                      <div key={s.stage}>
                        <div className="flex justify-between text-sm">
                          <span className="font-medium capitalize text-slate-700">
                            {s.stage}
                          </span>
                          <span className="text-xs text-slate-500 tabular-nums">
                            {s.count} deals · {formatCurrency(s.total_amount)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{
                              width: `${(s.total_amount / maxStageAmount) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {revenue && (
              <Card className="p-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Won Revenue by Month
                  </h2>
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
                  <div className="mt-4 space-y-3">
                    {revenue.items.map((m) => (
                      <div key={m.month}>
                        <div className="flex justify-between text-sm">
                          <span className="font-medium text-slate-700 tabular-nums">
                            {m.month}
                          </span>
                          <span className="text-xs font-medium text-slate-600 tabular-nums">
                            {formatCurrency(m.amount)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{
                              width: `${(m.amount / maxMonthAmount) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {tasks && (
              <Card className="p-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Task Health
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    Due this week: {tasks.due_this_week}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <div className="text-xs text-slate-500">Total</div>
                    <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                      {tasks.total}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Pending</div>
                    <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                      {tasks.pending}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Completed</div>
                    <div className="mt-1 text-xl font-semibold text-emerald-700 tabular-nums">
                      {tasks.done}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Overdue</div>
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
                  <h2 className="text-sm font-semibold text-slate-900">
                    Customers by Status
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    Total: {customers.total}
                  </span>
                </div>
                <div className="mt-4 divide-y divide-slate-100">
                  {Object.entries(customers.by_status).map(([status, count]) => (
                    <div
                      key={status}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <span className="font-medium capitalize text-slate-700">
                        {status}
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </>
      )}
    </div>
  );
}
