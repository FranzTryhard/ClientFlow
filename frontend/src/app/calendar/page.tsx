"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  PlusIcon,
} from "@/components/ui/Icons";
import { RevealOnScroll } from "@/components/ui/Motion";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  Card,
  INPUT_CLASS,
  LoadingRows,
  PageHeader,
} from "@/components/ui/Primitives";
import { createTask, listDeals, listTasks } from "@/lib/api";
import { formatCurrency, type Deal } from "@/types/deal";
import type { Task } from "@/types/task";

export default function CalendarPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [month, setMonth] = useState<number | null>(null);
  const [todayStr, setTodayStr] = useState("");

  // Quick add task modal state
  const [modalDate, setModalDate] = useState<string | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [savingTask, setSavingTask] = useState(false);

  const loadCalendarData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, d] = await Promise.all([
        listTasks({ limit: 100 }),
        listDeals({ limit: 100 }),
      ]);
      setTasks(t.items);
      setDeals(d.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load calendar");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      const now = new Date();
      setYear(now.getFullYear());
      setMonth(now.getMonth());
      setTodayStr(
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
          now.getDate(),
        ).padStart(2, "0")}`,
      );
      void loadCalendarData();
    });
  }, [loadCalendarData]);

  function prevMonth() {
    if (year === null || month === null) return;
    if (month === 0) {
      setMonth(11);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
  }

  function nextMonth() {
    if (year === null || month === null) return;
    if (month === 11) {
      setMonth(0);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
  }

  function goToday() {
    const now = new Date();
    setYear(now.getFullYear());
    setMonth(now.getMonth());
  }

  async function handleQuickAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!modalDate || !taskTitle.trim()) return;
    setSavingTask(true);
    try {
      const created = await createTask({
        title: taskTitle.trim(),
        description: taskDescription.trim() || null,
        due_date: modalDate,
        status: "pending",
      });
      setTasks((prev) => [created, ...prev]);
      setTaskTitle("");
      setTaskDescription("");
      setModalDate(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setSavingTask(false);
    }
  }

  if (year === null || month === null) {
    return (
      <Card>
        <LoadingRows rows={6} />
      </Card>
    );
  }

  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  function itemsForDay(day: number) {
    const dateStr = `${year}-${String((month ?? 0) + 1).padStart(2, "0")}-${String(
      day,
    ).padStart(2, "0")}`;
    return {
      dateStr,
      tasks: tasks.filter((x) => x.due_date === dateStr),
      deals: deals.filter((x) => x.expected_close_date === dateStr),
    };
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description="Task due dates and expected deal close dates across your pipeline."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={goToday}
              className={BUTTON_SECONDARY_CLASS}
            >
              Today
            </button>
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white shadow-xs">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="rounded-l-lg p-2 text-slate-600 hover:bg-slate-50"
              >
                <ChevronLeftIcon className="h-4 w-4" />
              </button>
              <span className="min-w-[140px] px-3 text-center text-sm font-semibold text-slate-900">
                {new Date(year, month).toLocaleString("default", {
                  month: "long",
                  year: "numeric",
                })}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="rounded-r-lg p-2 text-slate-600 hover:bg-slate-50"
              >
                <ChevronRightIcon className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setModalDate(todayStr || `${year}-${String(month + 1).padStart(2, "0")}-01`)}
              className={BUTTON_PRIMARY_CLASS}
            >
              <PlusIcon className="h-4 w-4" />
              <span>Add Task</span>
            </button>
          </div>
        }
      />

      {error && <AlertBanner message={error} />}

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
            Task due date
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Expected deal close
          </span>
        </div>
        <span className="text-slate-400">
          Hover any day to schedule a task
        </span>
      </div>

      <RevealOnScroll delayMs={50}>
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingRows rows={6} />
        ) : (
          <>
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-2.5">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
              {cells.map((day, idx) => {
                if (day === null) {
                  return <div key={idx} className="min-h-[108px] bg-slate-50/60" />;
                }
                const { dateStr, tasks: ts, deals: ds } = itemsForDay(day);
                const isToday = dateStr === todayStr;
                return (
                  <div
                    key={dateStr}
                    className={`group relative min-h-[108px] p-2 transition-colors hover:bg-slate-50/70 ${
                      isToday ? "bg-blue-50/40" : "bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                          isToday
                            ? "bg-blue-600 text-white"
                            : "text-slate-700"
                        }`}
                      >
                        {day}
                      </span>
                      <button
                        type="button"
                        onClick={() => setModalDate(dateStr)}
                        title={`Add task on ${dateStr}`}
                        aria-label={`Add task on ${dateStr}`}
                        className="rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-slate-200/70 hover:text-slate-700 group-hover:opacity-100 focus:opacity-100"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {ts.map((t) => (
                        <Link
                          key={`t-${t.id}`}
                          href="/tasks"
                          title={t.title}
                          className={`block truncate rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                            t.status === "done"
                              ? "bg-slate-100 text-slate-500 line-through"
                              : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                          }`}
                        >
                          {t.title}
                        </Link>
                      ))}
                      {ds.map((d) => (
                        <Link
                          key={`d-${d.id}`}
                          href="/deals"
                          title={`${d.title} · ${formatCurrency(d.amount)}`}
                          className="block truncate rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-100"
                        >
                          {d.title}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>
      </RevealOnScroll>

      {modalDate && (
        <div
          className="animate-cf-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalDate(null)}
        >
          <div
            className="animate-cf-scale-in w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Schedule Task
                </h2>
                <p className="text-xs text-slate-500">Due date: {modalDate}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalDate(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleQuickAddTask} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Follow up with stakeholder"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  placeholder="Optional details…"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalDate(null)}
                  className={BUTTON_SECONDARY_CLASS}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTask || !taskTitle.trim()}
                  className={BUTTON_PRIMARY_CLASS}
                >
                  {savingTask ? "Saving…" : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}