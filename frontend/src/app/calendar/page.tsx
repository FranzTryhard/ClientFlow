"use client";

import { useEffect, useState } from "react";

import { listDeals, listTasks } from "@/lib/api";
import type { Deal } from "@/types/deal";
import type { Task } from "@/types/task";

export default function CalendarPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState(0);
  const [month, setMonth] = useState(0);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      const now = new Date();
      setYear(now.getFullYear());
      setMonth(now.getMonth());
      setInitialized(true);
    });
  }, []);

  useEffect(() => {
    if (!initialized) return;
    let active = true;
    Promise.all([listTasks({ limit: 100 }), listDeals({ limit: 100 })])
      .then(([t, d]) => {
        if (!active) return;
        setTasks(t.items);
        setDeals(d.items);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load");
      });
    return () => {
      active = false;
    };
  }, [initialized]);

  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  function itemsForDay(day: number) {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const t = tasks.filter((x) => x.due_date === dateStr);
    const d = deals.filter((x) => x.expected_close_date === dateStr);
    return { tasks: t, deals: d };
  }

  function prevMonth() {
    if (month === 0) {
      setMonth(11);
      setYear(year - 1);
    } else setMonth(month - 1);
  }
  function nextMonth() {
    if (month === 11) {
      setMonth(0);
      setYear(year + 1);
    } else setMonth(month + 1);
  }

  if (!initialized) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Calendar</h1>
        <div className="flex items-center gap-2">
          <button onClick={prevMonth} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1 text-sm">
            Prev
          </button>
          <span className="text-sm font-medium">
            {new Date(year, month).toLocaleString("default", { month: "long", year: "numeric" })}
          </span>
          <button onClick={nextMonth} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1 text-sm">
            Next
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, idx) => {
          if (day === null) return <div key={idx} className="min-h-[80px] rounded bg-slate-50 dark:bg-slate-800" />;
          const { tasks: ts, deals: ds } = itemsForDay(day);
          return (
            <div key={idx} className="min-h-[80px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">{day}</div>
              <div className="mt-1 space-y-0.5">
                {ts.map((t) => (
                  <div key={t.id} className="truncate rounded bg-blue-100 px-1 text-[10px] text-blue-800">
                    {t.title}
                  </div>
                ))}
                {ds.map((d) => (
                  <div key={d.id} className="truncate rounded bg-emerald-100 px-1 text-[10px] text-emerald-800">
                    {d.title}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}