"use client";

import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import {
  BriefcaseIcon,
  CheckSquareIcon,
  RotateCcwIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/ui/Icons";
import { RevealOnScroll } from "@/components/ui/Motion";
import {
  AlertBanner,
  Card,
  EmptyState,
  LoadingRows,
  PageHeader,
} from "@/components/ui/Primitives";
import {
  listTrash,
  purgeTrashItem,
  restoreCustomer,
  restoreDeal,
  restoreTask,
  type TrashResponse,
} from "@/lib/api";
import { formatCurrency } from "@/types/deal";

type TrashTab = "all" | "customers" | "deals" | "tasks";

interface TrashEntry {
  kind: "customers" | "deals" | "tasks";
  id: number;
  title: string;
  subtitle: string;
  deletedAt: string | null;
}

function formatDeletedAt(iso: string | null): string {
  if (!iso) return "Recently deleted";
  try {
    return `Deleted ${new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    })}`;
  } catch {
    return "Recently deleted";
  }
}

export default function TrashPage() {
  const confirmDialog = useConfirm();
  const [data, setData] = useState<TrashResponse>({
    customers: [],
    deals: [],
    tasks: [],
  });
  const [tab, setTab] = useState<TrashTab>("all");
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const res = await listTrash();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load trash");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  const entries: TrashEntry[] = [
    ...data.customers.map((c) => ({
      kind: "customers" as const,
      id: c.id,
      title: c.name,
      subtitle: [c.company, c.email, `Status: ${c.status}`]
        .filter(Boolean)
        .join(" · "),
      deletedAt: c.deleted_at,
    })),
    ...data.deals.map((d) => ({
      kind: "deals" as const,
      id: d.id,
      title: d.title,
      subtitle: `${formatCurrency(d.amount)} · Stage: ${d.stage}${d.customer ? ` · ${d.customer.name}` : ""}`,
      deletedAt: d.deleted_at,
    })),
    ...data.tasks.map((t) => ({
      kind: "tasks" as const,
      id: t.id,
      title: t.title,
      subtitle: `Status: ${t.status}${t.due_date ? ` · Due ${t.due_date}` : ""}${t.customer ? ` · ${t.customer.name}` : ""}`,
      deletedAt: t.deleted_at,
    })),
  ].sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));

  const visibleEntries =
    tab === "all" ? entries : entries.filter((item) => item.kind === tab);

  async function handleRestore(entry: TrashEntry) {
    const key = `restore-${entry.kind}-${entry.id}`;
    setBusyKey(key);
    setError(null);
    try {
      if (entry.kind === "customers") await restoreCustomer(entry.id);
      else if (entry.kind === "deals") await restoreDeal(entry.id);
      else await restoreTask(entry.id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed");
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePurge(entry: TrashEntry) {
    const ok = await confirmDialog.confirm({
      title: "Delete forever",
      message: `Permanently delete "${entry.title}"? This action cannot be undone.`,
      confirmLabel: "Delete forever",
      destructive: true,
    });
    if (!ok) return;

    const key = `purge-${entry.kind}-${entry.id}`;
    setBusyKey(key);
    setError(null);
    try {
      await purgeTrashItem(entry.kind, entry.id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Permanent delete failed");
    } finally {
      setBusyKey(null);
    }
  }

  const tabs: Array<{ value: TrashTab; label: string; count: number }> = [
    { value: "all", label: "All", count: entries.length },
    { value: "customers", label: "Customers", count: data.customers.length },
    { value: "deals", label: "Deals", count: data.deals.length },
    { value: "tasks", label: "Tasks", count: data.tasks.length },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trash"
        description="Recover deleted customers, deals, and tasks or remove them permanently."
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter trash by type">
            {tabs.map((item) => {
              const active = tab === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.value)}
                  className={`cf-press inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                    active
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                      active ? "bg-white/20 text-white" : "bg-white text-slate-600"
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {visibleEntries.length} deleted {visibleEntries.length === 1 ? "item" : "items"}
          </span>
        </div>
      </Card>

      {error && <AlertBanner message={error} />}

      <RevealOnScroll delayMs={60}>
        <Card className="overflow-hidden">
          {loading ? (
            <LoadingRows rows={4} />
          ) : visibleEntries.length === 0 ? (
            <EmptyState
              title="Trash is empty"
              description="Deleted customers, deals, and tasks appear here so you can restore them if needed."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {visibleEntries.map((entry) => {
                const restoring = busyKey === `restore-${entry.kind}-${entry.id}`;
                const purging = busyKey === `purge-${entry.kind}-${entry.id}`;
                const Icon =
                  entry.kind === "customers"
                    ? UsersIcon
                    : entry.kind === "deals"
                      ? BriefcaseIcon
                      : CheckSquareIcon;
                const badgeLabel =
                  entry.kind === "customers"
                    ? "Customer"
                    : entry.kind === "deals"
                      ? "Deal"
                      : "Task";
                const badgeTone =
                  entry.kind === "customers"
                    ? "bg-blue-50 text-blue-700"
                    : entry.kind === "deals"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700";

                return (
                  <li
                    key={`${entry.kind}-${entry.id}`}
                    className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${badgeTone}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {entry.title}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${badgeTone}`}>
                            {badgeLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {entry.subtitle}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {formatDeletedAt(entry.deletedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={restoring || purging}
                        onClick={() => void handleRestore(entry)}
                        className="cf-press inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                      >
                        <RotateCcwIcon className="h-3.5 w-3.5" />
                        <span>{restoring ? "Restoring…" : "Restore"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={restoring || purging}
                        onClick={() => void handlePurge(entry)}
                        className="cf-press inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                        <span>{purging ? "Deleting…" : "Delete Forever"}</span>
                      </button>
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
