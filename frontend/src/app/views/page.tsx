"use client";

import { useEffect, useState } from "react";

import { deleteView, listViews } from "@/lib/api";
import type { SavedView } from "@/types/view";

export default function ViewsPage() {
  const [items, setItems] = useState<SavedView[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      setItems(await listViews());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }

  useEffect(() => {
    queueMicrotask(() => {
      refresh();
    });
  }, []);

  async function handleDelete(id: number) {
    try {
      await deleteView(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Saved views</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ul className="space-y-2">
        {items.map((v) => (
          <li key={v.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
            <div>
              <div className="font-medium">{v.name}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {v.entity_type} · {v.sort ?? "default sort"}
              </div>
            </div>
            <button onClick={() => handleDelete(v.id)} className="text-sm text-red-600 hover:underline">
              Delete
            </button>
          </li>
        ))}
        {items.length === 0 && <p className="text-sm text-slate-400">No saved views.</p>}
      </ul>
    </div>
  );
}