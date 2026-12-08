"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIcon,
  PlusIcon,
} from "@/components/ui/Icons";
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
import { listActivities } from "@/lib/api";
import type { Activity } from "@/types/activity";

const ENTITY_TYPES = ["", "customer", "deal", "task", "interaction", "attachment"];
const ACTIONS = ["", "create", "update", "delete", "stage", "status"];

const ENTITY_BADGE: Record<string, string> = {
  customer: "bg-blue-50 text-blue-700 ring-blue-600/20",
  deal: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  task: "bg-amber-50 text-amber-700 ring-amber-600/20",
  interaction: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  attachment: "bg-slate-100 text-slate-700 ring-slate-500/20",
};

function entityHref(a: Activity): string | null {
  if (a.entity_type === "customer") return `/customers/${a.entity_id}`;
  if (a.entity_type === "deal") return `/deals`;
  if (a.entity_type === "task") return `/tasks`;
  if (a.entity_type === "interaction" && a.details) {
    const match = a.details.match(/\[customer #(\d+)\]/i);
    if (match?.[1]) return `/customers/${match[1]}`;
  }
  if (a.entity_type === "attachment") return `/attachments`;
  return null;
}

function cleanDetails(a: Activity): string | null {
  if (!a.details) return null;
  if (a.entity_type === "interaction") {
    return a.details.replace(/^\[customer #\d+\]\s*/i, "");
  }
  return a.details;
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityType, setEntityType] = useState("");
  const [actionFilter, setActionFilter] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listActivities({
        entityType: entityType || undefined,
        limit: 50,
      });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activity");
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  useEffect(() => {
    const onLogged = () => {
      void refresh();
    };
    window.addEventListener("cf:interaction-logged", onLogged);
    return () => window.removeEventListener("cf:interaction-logged", onLogged);
  }, [refresh]);

  const filtered = items.filter(
    (a) => !actionFilter || a.action.toLowerCase().includes(actionFilter),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        description="Chronological audit trail of customer interactions, deals, tasks, and workspace updates."
        actions={
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("cf:open-quick-interaction"))
            }
            className={BUTTON_PRIMARY_CLASS}
          >
            <PlusIcon className="h-4 w-4" />
            <span>Log Interaction</span>
          </button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by entity type"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className={`${INPUT_CLASS} sm:w-44`}
            >
              {ENTITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t ? t.charAt(0).toUpperCase() + t.slice(1) : "All entities"}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className={`${INPUT_CLASS} sm:w-44`}
            >
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a ? a.charAt(0).toUpperCase() + a.slice(1) : "All actions"}
                </option>
              ))}
            </select>
            {(entityType || actionFilter) && (
              <button
                type="button"
                onClick={() => {
                  setEntityType("");
                  setActionFilter("");
                }}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                Reset filters
              </button>
            )}
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            Showing {filtered.length} {filtered.length === 1 ? "event" : "events"}
          </span>
        </div>
      </Card>

      {error && <AlertBanner message={error} />}

      <RevealOnScroll delayMs={60}>
        <Card>
          {loading ? (
            <LoadingRows rows={6} />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No matching activity"
              description="Interactions, deal updates, and task changes will appear here as your team works."
              action={
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(new CustomEvent("cf:open-quick-interaction"))
                  }
                  className={BUTTON_PRIMARY_CLASS}
                >
                  Log an Interaction
                </button>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {filtered.map((a) => {
                const href = entityHref(a);
                const badgeClass =
                  ENTITY_BADGE[a.entity_type] ??
                  "bg-slate-100 text-slate-700 ring-slate-500/20";
                const details = cleanDetails(a);
                return (
                  <li
                    key={a.id}
                    className="flex items-start gap-3.5 px-5 py-3.5 transition-all duration-150 hover:translate-x-0.5 hover:bg-slate-50/80"
                  >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <ActivityIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${badgeClass}`}
                      >
                        {a.entity_type}
                      </span>
                      {href ? (
                        <Link
                          href={href}
                          className="text-sm font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                        >
                          {a.entity_type === "interaction"
                            ? details || `Interaction #${a.entity_id}`
                            : `${a.entity_type.charAt(0).toUpperCase() + a.entity_type.slice(1)} #${a.entity_id}`}
                        </Link>
                      ) : (
                        <span className="text-sm font-semibold text-slate-900">
                          {a.entity_type} #{a.entity_id}
                        </span>
                      )}
                      <span className="text-xs font-medium text-slate-500">
                        · {a.action.replace(/_/g, " ")}
                      </span>
                    </div>
                    {details && a.entity_type !== "interaction" && (
                      <p className="mt-1 text-sm text-slate-600">{details}</p>
                    )}
                    <div className="mt-1 text-xs text-slate-400">
                      <span>{a.actor ?? "System"}</span>
                      <span className="mx-1.5">·</span>
                      <span title={new Date(a.created_at).toLocaleString()}>
                        {relativeTime(a.created_at)}
                      </span>
                    </div>
                  </div>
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
