"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import { BookmarkIcon, ExternalLinkIcon } from "@/components/ui/Icons";
import { RevealOnScroll } from "@/components/ui/Motion";
import {
  AlertBanner,
  BUTTON_SECONDARY_CLASS,
  Card,
  EmptyState,
  LoadingRows,
  PageHeader,
} from "@/components/ui/Primitives";
import { deleteView, listViews } from "@/lib/api";
import type { SavedView } from "@/types/view";

function buildViewHref(v: SavedView): string {
  const params = new URLSearchParams();
  const filters = v.filters ?? {};
  if (v.entity_type === "customers") {
    if (typeof filters.status === "string" && filters.status) {
      params.set("status", filters.status);
    }
    if (v.sort) {
      params.set("sort", v.sort);
    }
    const qs = params.toString();
    return `/customers${qs ? `?${qs}` : ""}`;
  }
  if (v.entity_type === "deals") {
    if (typeof filters.stage === "string" && filters.stage && filters.stage !== "all") {
      params.set("stage", filters.stage);
    }
    const qs = params.toString();
    return `/deals${qs ? `?${qs}` : ""}`;
  }
  if (v.entity_type === "tasks") {
    return "/tasks";
  }
  return "/customers";
}

function formatFilterEntries(v: SavedView): Array<{ label: string; value: string }> {
  const entries: Array<{ label: string; value: string }> = [];
  for (const [key, raw] of Object.entries(v.filters ?? {})) {
    if (raw === null || raw === undefined || raw === "" || raw === "all") continue;
    entries.push({ label: key, value: String(raw) });
  }
  if (v.sort) {
    entries.push({ label: "sort", value: v.sort });
  }
  return entries;
}

export default function ViewsPage() {
  const confirmDialog = useConfirm();
  const [items, setItems] = useState<SavedView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listViews());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load saved views");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  async function handleDelete(v: SavedView) {
    const ok = await confirmDialog.confirm({
      title: "Delete Saved View",
      message: `Remove "${v.name}" from your saved views?`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteView(v.id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved Views"
        description="Jump straight back into filtered customer segments and sales pipeline boards."
        actions={
          <div className="flex items-center gap-2">
            <Link href="/customers" className={BUTTON_SECONDARY_CLASS}>
              Customers
            </Link>
            <Link href="/deals" className={BUTTON_SECONDARY_CLASS}>
              Deals Pipeline
            </Link>
          </div>
        }
      />

      {error && <AlertBanner message={error} />}

      <RevealOnScroll delayMs={50}>
      <Card>
        {loading ? (
          <LoadingRows rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No saved views yet"
            description="Apply filters on the Customers or Deals pages and click Save View to bookmark them here."
            action={
              <Link
                href="/customers"
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Explore Customers
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((v) => {
              const href = buildViewHref(v);
              const chips = formatFilterEntries(v);
              return (
                <li
                  key={v.id}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <BookmarkIcon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={href}
                          className="text-sm font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                        >
                          {v.name}
                        </Link>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                          {v.entity_type}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {chips.length === 0 ? (
                          <span className="text-xs text-slate-400">
                            Default unfiltered view
                          </span>
                        ) : (
                          chips.map((c) => (
                            <span
                              key={`${c.label}-${c.value}`}
                              className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600"
                            >
                              <span className="font-medium text-slate-500">
                                {c.label}:
                              </span>{" "}
                              {c.value}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <Link
                      href={href}
                      className="cf-press inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
                    >
                      <span>Open View</span>
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(v)}
                      className="cf-press rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      Delete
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