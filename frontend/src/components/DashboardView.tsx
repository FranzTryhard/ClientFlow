"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  BriefcaseIcon,
  CheckSquareIcon,
  MessageSquareIcon,
  PlusIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { RevealOnScroll } from "@/components/ui/Motion";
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
import { getDashboardSummary, listTasks, updateTask } from "@/lib/api";
import { useHydrated } from "@/lib/auth-state";
import type { DashboardSummary } from "@/types/dashboard";
import { formatCurrency } from "@/types/deal";
import type { Task } from "@/types/task";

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
  const hydrated = useHydrated();
  const today = hydrated ? new Date().toISOString().slice(0, 10) : "";

  const [data, setData] = useState<DashboardSummary | null>(null);
  const [pendingTasks, setPendingTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [summary, taskRes] = await Promise.all([
        getDashboardSummary(),
        listTasks({ status: "pending", limit: 6 }),
      ]);
      setData(summary);
      setPendingTasks(taskRes.items);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
    const interval = setInterval(() => {
      void load();
    }, 60000);
    const onInteractionLogged = () => {
      void load();
    };
    window.addEventListener("cf:interaction-logged", onInteractionLogged);
    return () => {
      clearInterval(interval);
      window.removeEventListener("cf:interaction-logged", onInteractionLogged);
    };
  }, [load]);

  async function handleCompleteTask(task: Task) {
    setPendingTasks((prev) => prev.filter((t) => t.id !== task.id));
    try {
      await updateTask(task.id, { status: "done" });
      await load();
    } catch {
      await load();
    }
  }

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
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("cf:open-quick-interaction"))}
              className={BUTTON_SECONDARY_CLASS}
            >
              <MessageSquareIcon className="h-4 w-4 text-blue-600" />
              <span>Log Interaction</span>
            </button>
            <Link href="/deals" className={BUTTON_SECONDARY_CLASS}>
              View Pipeline
            </Link>
            <Link href="/customers/new" className={BUTTON_PRIMARY_CLASS}>
              <PlusIcon className="h-4 w-4" />
              <span>New Customer</span>
            </Link>
          </>
        }
      />

      <RevealOnScroll delayMs={40}>
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            href="/customers"
            label="Customers"
            value={data.customers.total}
            hint={`${data.customers.by_status.active} active · ${data.customers.by_status.lead} leads`}
            icon={<UsersIcon className="h-4 w-4" />}
          />
          <StatCard
            href="/deals"
            label="Open Pipeline"
            value={formatCurrency(data.deals.open_value)}
            hint={`${data.deals.open_count} active deals`}
            icon={<BriefcaseIcon className="h-4 w-4" />}
          />
          <StatCard
            href="/tasks"
            label="Pending Tasks"
            value={data.tasks.pending}
            hint={`${data.tasks.done} completed`}
            icon={<CheckSquareIcon className="h-4 w-4" />}
          />
          <StatCard
            href="/tasks"
            label="Overdue Tasks"
            value={data.tasks.overdue}
            tone={data.tasks.overdue > 0 ? "danger" : "default"}
            hint={
              data.tasks.overdue > 0
                ? "Needs attention"
                : "All scheduled tasks on track"
            }
            icon={<CheckSquareIcon className="h-4 w-4" />}
          />
        </section>
      </RevealOnScroll>

      <RevealOnScroll delayMs={90}>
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
                  <Link
                    href={`/deals?stage=${stage}`}
                    className="w-24 text-xs font-medium text-slate-600 hover:text-blue-600"
                  >
                    {meta.label}
                  </Link>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`animate-cf-grow-x h-full rounded-full transition-all duration-300 ${meta.bar}`}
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
                  <li key={deal.id}>
                    <Link
                      href={`/deals?stage=${deal.stage}`}
                      className="flex items-center justify-between gap-4 px-5 py-3 text-sm transition-all duration-150 hover:translate-x-0.5 hover:bg-slate-50/90"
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
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        </section>
      </RevealOnScroll>

      <RevealOnScroll delayMs={140}>
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Customer Activity
            </h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("cf:open-quick-interaction"))}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                + Log interaction
              </button>
              <Link
                href="/activities"
                className="text-xs font-medium text-slate-500 hover:text-slate-900 hover:underline"
              >
                Activity log
              </Link>
            </div>
          </div>
          {data.recent_activity.length === 0 ? (
            <EmptyState
              title="No customer activity yet"
              description="Notes, calls, emails, and meetings logged on a customer profile will appear here."
              action={
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("cf:open-quick-interaction"))}
                  className={BUTTON_SECONDARY_CLASS}
                >
                  Log Interaction
                </button>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recent_activity.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-1 px-5 py-3 text-sm transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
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

        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Upcoming Tasks
            </h2>
            <Link
              href="/tasks"
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Manage tasks
            </Link>
          </div>
          {pendingTasks.length === 0 ? (
            <EmptyState
              title="All caught up"
              description="No pending tasks remaining."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingTasks.map((task) => {
                const overdue =
                  task.due_date !== null &&
                  today !== "" &&
                  task.due_date < today;
                return (
                  <li
                    key={task.id}
                    className="flex items-start gap-3 px-5 py-3 transition-colors duration-150 hover:bg-slate-50/70"
                  >
                    <input
                      type="checkbox"
                      checked={false}
                      onChange={() => void handleCompleteTask(task)}
                      aria-label={`Complete task "${task.title}"`}
                      className="cf-press mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {task.title}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                        {task.due_date && (
                          <span className={overdue ? "font-medium text-rose-600" : undefined}>
                            Due {task.due_date}
                            {overdue ? " · Overdue" : ""}
                          </span>
                        )}
                        {task.customer && (
                          <Link
                            href={`/customers/${task.customer.id}`}
                            className="text-blue-600 hover:underline"
                          >
                            {task.customer.name}
                          </Link>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>
      </RevealOnScroll>
    </div>
  );
}
