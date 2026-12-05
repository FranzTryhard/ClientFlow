"use client";

import { useEffect, useState } from "react";

import { listActivities } from "@/lib/api";
import type { Activity } from "@/types/activity";

export default function ActivitiesPage() {
  const [items, setItems] = useState<Activity[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listActivities({ limit: 50 })
      .then((res) => {
        if (active) setItems(res.items);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ul className="space-y-2">
        {items.map((a) => (
          <li key={a.id} className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-sm font-medium">
              {a.entity_type} #{a.entity_id} — {a.action}
            </div>
            <div className="text-xs text-slate-500">
              {a.actor ?? "system"} · {new Date(a.created_at).toLocaleString()}
            </div>
            {a.details && <div className="mt-1 text-xs text-slate-600">{a.details}</div>}
          </li>
        ))}
        {items.length === 0 && <p className="text-sm text-slate-400">No activity yet.</p>}
      </ul>
    </div>
  );
}