"use client";

import { useCallback, useEffect, useState } from "react";

import {
  createTask,
  deleteTask,
  listTasks,
  updateTask,
} from "@/lib/api";
import { useConfirm } from "@/components/ConfirmDialog";
import type { Task, TaskCreate, TaskStatus } from "@/types/task";

const STATUS_FILTERS: Array<{ value: "" | TaskStatus; label: string }> = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "done", label: "Done" },
];

export function TasksBoard() {
  const confirmDialog = useConfirm();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<"" | TaskStatus>("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [today, setToday] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listTasks({
        status: filter || undefined,
        search: search.trim() || undefined,
      });
      setTasks(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToday(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await load();
    })();
    return () => {
      active = false;
    };
  }, [load]);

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
      };
      await createTask(payload);
      setTitle("");
      setDescription("");
      setDueDate("");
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
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Tasks</h1>
      </header>

      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New task title…"
            className="flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={creating}
            className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {creating ? "Adding…" : "Add"}
          </button>
        </div>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          rows={2}
          className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
      </form>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-2">
          {STATUS_FILTERS.map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => setFilter(option.value)}
              className={`rounded-full px-3 py-1 text-sm ${
                filter === option.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tasks…"
          className="flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {error ? (
        <p className="rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : null}

      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>
      ) : tasks.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">No tasks yet.</p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((task) => {
            const overdue =
              task.status === "pending" &&
              task.due_date !== null &&
              today !== "" &&
              task.due_date < today;
            return (
              <li
                key={task.id}
                className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-sm"
              >
                <input
                  type="checkbox"
                  checked={task.status === "done"}
                  onChange={() => void toggleStatus(task)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <p
                    className={`text-sm font-medium ${
                      task.status === "done"
                        ? "text-slate-400 line-through"
                        : "text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.description ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{task.description}</p>
                  ) : null}
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
                    {task.due_date ? (
                      <span
                        className={
                          overdue ? "font-medium text-rose-600" : undefined
                        }
                      >
                        Due {task.due_date}
                        {overdue ? " (overdue)" : ""}
                      </span>
                    ) : null}
                    {task.customer ? (
                      <span>· {task.customer.name}</span>
                    ) : null}
                    {task.deal ? <span>· {task.deal.title}</span> : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(task)}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Delete
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}