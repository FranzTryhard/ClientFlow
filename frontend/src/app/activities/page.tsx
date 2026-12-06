"use client";

import { useEffect, useState } from "react";

import { listActivities } from "@/lib/api";
import type { Activity } from "@/types/activity";

const ENTITY_TYPES = ["", "customer", "deal", "task", "interaction", "attachment"];

export default function ActivitiesPage() {
  const [items, setItems] = useState<Activity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [entityType, setEntityType] = useState("");

  async function refresh() {
    try {
      const res = await listActivities({ entityType: entityType || undefined, limit: 50 });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) refresh();
    });
    return () => {
      active = false;
    };
  }, [entityType]);

  const iconFor = (action: string) => {
    if (action.includes("create")) return "➕";
    if (action.includes("update")) return "✏️";
    if (action.includes("delete")) return "🗑️";
    if (action.includes("stage")) return "📊";
    if (action.includes("status")) return "✅";
    return "•";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1 text-sm"
        >
          {ENTITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t || "All"}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ul className="space-y-2">
        {items.map((a) => (
          <li key={a.id} className="flex gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
            <span className="text-lg">{iconFor(a.action)}</span>
            <div className="flex-1">
              <div className="text-sm font-medium">
                {a.entity_type} #{a.entity_id} — {a.action}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {a.actor ?? "system"} · {new Date(a.created_at).toLocaleString()}
              </div>
              {a.details && <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">{a.details}</div>}
            </div>
          </li>
        ))}
        {items.length === 0 && <p className="text-sm text-slate-400">No activity yet.</p>}
      </ul>
    </div>
  );
}