"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import { SearchIcon } from "@/components/ui/Icons";
import { RevealOnScroll } from "@/components/ui/Motion";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  Card,
  EmptyState,
  INPUT_CLASS,
  LoadingRows,
  PageHeader,
} from "@/components/ui/Primitives";
import {
  createTask,
  deleteTask,
  listCustomers,
  listDeals,
  listTasks,
  updateTask,
} from "@/lib/api";
import { useHydrated } from "@/lib/auth-state";
import type { Customer } from "@/types/customer";
import type { Deal } from "@/types/deal";
import type { Task, TaskCreate, TaskStatus } from "@/types/task";

const STATUS_FILTERS: Array<{ value: "" | TaskStatus; label: string }> = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "done", label: "Done" },
];

export function TasksBoard() {
  const confirmDialog = useConfirm();
  const hydrated = useHydrated();
  const today = hydrated ? new Date().toISOString().slice(0, 10) : "";

  const [tasks, setTasks] = useState<Task[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [filter, setFilter] = useState<"" | TaskStatus>("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [customerId, setCustomerId] = useState<string>("");
  const [dealId, setDealId] = useState<string>("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await listTasks({
        status: filter || undefined,
        search: search.trim() || undefined,
      });
      setTasks(res.items);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  useEffect(() => {
    let active = true;
    Promise.all([listCustomers({ limit: 100 }), listDeals({ limit: 100 })])
      .then(([c, d]) => {
        if (!active) return;
        setCustomers(c.items);
        setDeals(d.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const payload: TaskCreate = {
        title: title.trim(),
        description: description.trim() || null,
        due_date: dueDate || null,
        customer_id: customerId ? Number(customerId) : null,
        deal_id: dealId ? Number(dealId) : null,
      };
      await createTask(payload);
      setTitle("");
      setDescription("");
      setDueDate("");
      setCustomerId("");
      setDealId("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setCreating(false);
    }
  }

  async function toggleStatus(task: Task) {
    const next: TaskStatus = task.status === "done" ? "pending" : "done";
    try {
      await updateTask(task.id, { status: next });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update task");
    }
  }

  async function handleDelete(task: Task) {
    const ok = await confirmDialog.confirm({
      title: "Delete task",
      message: `Delete task "${task.title}"?`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteTask(task.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete task");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Track follow-ups, due dates, and customer action items."
      />

      <Card className="p-5">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <label htmlFor="task-title" className="sr-only">
                Task title
              </label>
              <input
                id="task-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Add a follow-up task…"
                className={INPUT_CLASS}
                required
              />
            </div>
            <div className="sm:w-44">
              <label htmlFor="task-due-date" className="sr-only">
                Due date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className={BUTTON_PRIMARY_CLASS}
            >
              {creating ? "Adding…" : "Add Task"}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              aria-label="Link customer (optional)"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Link customer (optional)</option>
              {customers.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                  {c.company ? ` (${c.company})` : ""}
                </option>
              ))}
            </select>
            <select
              aria-label="Link deal (optional)"
              value={dealId}
              onChange={(e) => setDealId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Link deal (optional)</option>
              {deals.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-description" className="sr-only">
              Description
            </label>
            <textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes or context…"
              rows={2}
              className={INPUT_CLASS}
            />
          </div>
        </form>
      </Card>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter tasks by status">
            {STATUS_FILTERS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(option.value)}
                  className={`cf-press rounded-lg px-3 py-1.5 text-sm font-medium ${
                    active
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-72">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks…"
              aria-label="Search tasks"
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        </div>
      </Card>

      {error && <AlertBanner message={error} />}

      <RevealOnScroll delayMs={60}>
        <Card className="overflow-hidden">
          {loading ? (
            <LoadingRows rows={5} />
          ) : tasks.length === 0 ? (
            <EmptyState
              title="No tasks found"
              description="Add a task above or clear your filters to view completed items."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {tasks.map((task) => {
                const overdue =
                  task.status === "pending" &&
                  task.due_date !== null &&
                  today !== "" &&
                  task.due_date < today;
                return (
                  <li
                    key={task.id}
                    className="flex items-start gap-3.5 px-5 py-3.5 transition-colors duration-150 hover:bg-slate-50/80"
                  >
                    <input
                      type="checkbox"
                      checked={task.status === "done"}
                      onChange={() => void toggleStatus(task)}
                      aria-label={`Mark "${task.title}" as ${task.status === "done" ? "pending" : "done"}`}
                      className="cf-press mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        task.status === "done"
                          ? "text-slate-400 line-through"
                          : "text-slate-900"
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {task.description}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                      {task.due_date && (
                        <span
                          className={
                            overdue
                              ? "rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20"
                              : undefined
                          }
                        >
                          Due {task.due_date}
                          {overdue ? " · Overdue" : ""}
                        </span>
                      )}
                      {task.customer && (
                        <Link
                          href={`/customers/${task.customer.id}`}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          · {task.customer.name}
                        </Link>
                      )}
                      {task.deal && (
                        <Link
                          href="/deals"
                          className="font-medium text-slate-700 hover:text-blue-600 hover:underline"
                        >
                          · {task.deal.title}
                        </Link>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(task)}
                    className="cf-press rounded px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      </RevealOnScroll>
    </div>
  );
}
