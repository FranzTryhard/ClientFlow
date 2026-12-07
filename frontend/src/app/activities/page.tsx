"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { listActivities } from "@/lib/api";
import type { Activity } from "@/types/activity";

const ENTITY_TYPES = ["", "customer", "deal", "task", "interaction", "attachment"];
const ACTIONS = ["", "create", "update", "delete", "stage", "status"];

function entityHref(a: Activity): string | null {
  if (a.entity_type === "customer") return `/customers/${a.entity_id}`;
  if (a.entity_type === "deal") return `/deals`;
  if (a.entity_type === "task") return `/tasks`;
  return null;
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function ActivitiesPage() {
  const [items, setItems] = useState<Activity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [entityType, setEntityType] = useState("");
  const [actionFilter, setActionFilter] = useState("");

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

  const filtered = items.filter((a) => !actionFilter || a.action.includes(actionFilter));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Activity</h1>
        <div className="flex items-center gap-2">
          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-1 text-sm"
          >
            {ENTITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t || "All entities"}
              </option>
            ))}
          </select>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-1 text-sm"
          >
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a || "All actions"}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-500">No activity yet.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((a) => {
            const href = entityHref(a);
            const label = `${a.entity_type} #${a.entity_id}`;
            return (
              <li key={a.id} className="flex gap-3 rounded-lg border border-slate-200 bg-white p-3">
                <div className="flex-1">
                  <div className="text-sm font-semibold text-slate-900">
                    {href ? (
                      <Link href={href} className="text-blue-600 hover:underline">
                        {label}
                      </Link>
                    ) : (
                      label
                    )}
                    <span className="text-slate-500"> — {a.action}</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {a.actor ?? "system"} · {relativeTime(a.created_at)}
                    <span className="text-slate-400"> ({new Date(a.created_at).toLocaleString()})</span>
                  </div>
                  {a.details && <div className="mt-1 text-xs text-slate-600">{a.details}</div>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
