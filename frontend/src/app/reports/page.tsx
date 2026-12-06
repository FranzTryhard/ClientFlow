"use client";

import { useEffect, useState } from "react";

import {
  getConversionReport,
  getCustomersReport,
  getPipelineReport,
  getRevenueByMonthReport,
  getTasksReport,
} from "@/lib/api";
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
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load reports");
      });
    return () => {
      active = false;
    };
  }, []);

  const maxStageAmount = pipeline ? Math.max(...pipeline.stages.map((s) => s.total_amount), 1) : 1;
  const maxMonthAmount = revenue ? Math.max(...revenue.items.map((m) => m.amount), 1) : 1;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {conversion && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-lg font-medium">Deal conversion</h2>
          <div className="mt-3 grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-semibold">{conversion.total}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Total deals</div>
            </div>
            <div>
              <div className="text-2xl font-semibold">{conversion.won}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Won</div>
            </div>
            <div>
              <div className="text-2xl font-semibold">{(conversion.win_rate * 100).toFixed(1)}%</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Win rate</div>
            </div>
          </div>
        </section>
      )}

      {pipeline && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-lg font-medium">Pipeline by stage</h2>
          <div className="mt-4 space-y-3">
            {pipeline.stages.map((s) => (
              <div key={s.stage}>
                <div className="flex justify-between text-sm">
                  <span className="capitalize">{s.stage}</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {s.count} deals · ${s.total_amount.toFixed(2)}
                  </span>
                </div>
                <div className="mt-1 h-2 rounded bg-slate-100">
                  <div
                    className="h-2 rounded bg-blue-500"
                    style={{ width: `${(s.total_amount / maxStageAmount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 text-sm text-slate-600 dark:text-slate-400">
            Total: {pipeline.total_count} deals · ${pipeline.total_amount.toFixed(2)}
          </div>
        </section>
      )}

      {revenue && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-lg font-medium">Won revenue by month</h2>
          <div className="mt-4 space-y-2">
            {revenue.items.map((m) => (
              <div key={m.month}>
                <div className="flex justify-between text-sm">
                  <span>{m.month}</span>
                  <span className="text-slate-500 dark:text-slate-400">${m.amount.toFixed(2)}</span>
                </div>
                <div className="mt-1 h-2 rounded bg-slate-100">
                  <div
                    className="h-2 rounded bg-emerald-500"
                    style={{ width: `${(m.amount / maxMonthAmount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            {revenue.items.length === 0 && (
              <p className="text-sm text-slate-400">No won deals in range.</p>
            )}
          </div>
        </section>
      )}

      {tasks && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-lg font-medium">Task health</h2>
          <div className="mt-3 grid grid-cols-4 gap-4 text-center">
            <div>
              <div className="text-2xl font-semibold">{tasks.total}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Total</div>
            </div>
            <div>
              <div className="text-2xl font-semibold">{tasks.pending}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Pending</div>
            </div>
            <div>
              <div className="text-2xl font-semibold">{tasks.done}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Done</div>
            </div>
            <div>
              <div className="text-2xl font-semibold">{tasks.overdue}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Overdue</div>
            </div>
          </div>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Due this week: {tasks.due_this_week}</p>
        </section>
      )}

      {customers && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-lg font-medium">Customers by status</h2>
          <div className="mt-3 space-y-2">
            {Object.entries(customers.by_status).map(([status, count]) => (
              <div key={status} className="flex justify-between text-sm">
                <span className="capitalize">{status}</span>
                <span className="text-slate-500 dark:text-slate-400">{count}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Total: {customers.total}</p>
        </section>
      )}
    </div>
  );
}