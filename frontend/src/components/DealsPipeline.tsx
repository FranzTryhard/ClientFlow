"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import { DealForm } from "@/components/DealForm";
import {
  BookmarkIcon,
  CloseIcon,
  GripVerticalIcon,
  PaperclipIcon,
  PlusIcon,
  SearchIcon,
} from "@/components/ui/Icons";
import { RevealOnScroll } from "@/components/ui/Motion";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  Card,
  EmptyState,
  PageHeader,
  StatCard,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/Toaster";
import {
  createDeal,
  createView,
  deleteDeal,
  listCustomers,
  listDeals,
  loadAuthToken,
  updateDeal,
} from "@/lib/api";
import type { Customer } from "@/types/customer";
import {
  DEAL_STAGES,
  formatCurrency,
  type Deal,
  type DealCreate,
  type DealStage,
} from "@/types/deal";

type ViewMode = "board" | "table";
type SortKey = "title" | "amount" | "close" | "stage";

const STAGE_LABEL: Record<DealStage, string> = {
  qualified: "Qualified",
  proposal: "Proposal sent",
  negotiation: "Negotiation",
  won: "Closed won",
  lost: "Lost",
};

const STAGE_DOT: Record<DealStage, string> = {
  qualified: "bg-slate-400",
  proposal: "bg-blue-600",
  negotiation: "bg-amber-500",
  won: "bg-emerald-600",
  lost: "bg-rose-400",
};

const STAGE_ORDER: DealStage[] = ["qualified", "proposal", "negotiation", "won"];

function ownerInitials(name?: string | null) {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="h-4 w-3/4 rounded bg-slate-200" />
      <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5">
        <div className="h-4 w-20 rounded bg-slate-100" />
        <div className="h-5 w-5 rounded-full bg-slate-100" />
      </div>
    </div>
  );
}

export function DealsPipeline() {
  const confirmDialog = useConfirm();
  const toast = useToast();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<DealStage | "all">("all");
  const [sortKey, setSortKey] = useState<SortKey>("close");
  const [view, setView] = useState<ViewMode>("board");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [draggedDealId, setDraggedDealId] = useState<number | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);
  const [savingView, setSavingView] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      const sp = new URLSearchParams(window.location.search);
      const initialStage = sp.get("stage") as DealStage | null;
      if (
        initialStage &&
        ["qualified", "proposal", "negotiation", "won", "lost"].includes(initialStage)
      ) {
        setStageFilter(initialStage);
      }
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [d, c] = await Promise.all([
        listDeals({ limit: 100 }),
        listCustomers({ limit: 100 }),
      ]);
      setDeals(d.items);
      setCustomers(c.items);
      setSelectedDeal((prev) =>
        prev ? d.items.find((x) => x.id === prev.id) ?? null : null,
      );
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load deals");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  useEffect(() => {
    if (!showCreateForm && !editingDeal && !selectedDeal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowCreateForm(false);
        setEditingDeal(null);
        setSelectedDeal(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreateForm, editingDeal, selectedDeal]);

  const customerName = useCallback(
    (id: number) => customers.find((c) => c.id === id)?.name ?? `#${id}`,
    [customers],
  );

  const filtered = useMemo(() => {
    const out = deals.filter((d) => {
      if (stageFilter !== "all" && d.stage !== stageFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        d.title.toLowerCase().includes(q) ||
        customerName(d.customer_id).toLowerCase().includes(q)
      );
    });
    return [...out].sort((a, b) => {
      if (sortKey === "title") return a.title.localeCompare(b.title);
      if (sortKey === "amount") return Number(b.amount) - Number(a.amount);
      if (sortKey === "stage") {
        return STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage);
      }
      const da = a.expected_close_date
        ? new Date(a.expected_close_date).getTime()
        : Infinity;
      const db = b.expected_close_date
        ? new Date(b.expected_close_date).getTime()
        : Infinity;
      return da - db;
    });
  }, [deals, search, stageFilter, sortKey, customerName]);

  const totalPipeline = filtered.reduce((s, d) => s + Number(d.amount), 0);
  const wonCount = filtered.filter((d) => d.stage === "won").length;
  const closingThisMonth = filtered.filter((d) => {
    if (!d.expected_close_date) return false;
    const dd = new Date(d.expected_close_date);
    const now = new Date();
    return (
      dd.getFullYear() === now.getFullYear() &&
      dd.getMonth() === now.getMonth()
    );
  }).length;
  const winRate = filtered.length
    ? Math.round((wonCount / filtered.length) * 1000) / 10
    : 0;

  async function openCreateModal() {
    setCustomersLoading(true);
    setShowCreateForm(true);
    loadAuthToken();
    try {
      const c = await listCustomers({ limit: 100 });
      setCustomers(c.items || []);
    } catch {
      setCustomers([]);
    } finally {
      setCustomersLoading(false);
    }
  }

  async function handleCreate(payload: DealCreate) {
    await createDeal(payload);
    setShowCreateForm(false);
    await refresh();
  }

  async function handleUpdate(id: number, payload: Partial<DealCreate>) {
    await updateDeal(id, payload);
    setEditingDeal(null);
    await refresh();
  }

  async function handleDelete(deal: Deal) {
    const ok = await confirmDialog.confirm({
      title: "Delete deal",
      message: `Delete deal "${deal.title}"?`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    await deleteDeal(deal.id);
    if (selectedDeal?.id === deal.id) setSelectedDeal(null);
    await refresh();
  }

  async function moveStage(deal: Deal, stage: DealStage) {
    if (deal.stage === stage) return;
    const previous = deals;
    setDeals((prev) =>
      prev.map((d) => (d.id === deal.id ? { ...d, stage } : d)),
    );
    try {
      await updateDeal(deal.id, { stage });
      await refresh();
    } catch (e) {
      setDeals(previous);
      setError(e instanceof Error ? e.message : "Failed to move deal");
    }
  }

  async function handleSaveView() {
    setSavingView(true);
    try {
      const label = stageFilter === "all" ? "All" : STAGE_LABEL[stageFilter];
      await createView({
        name: `${label} Deals (${sortKey})`,
        entity_type: "deals",
        filters: stageFilter === "all" ? {} : { stage: stageFilter },
        sort: sortKey,
      });
      toast.show("Saved view to Saved Views", "success");
    } catch (err) {
      toast.show(
        err instanceof Error ? err.message : "Failed to save view",
        "error",
      );
    } finally {
      setSavingView(false);
    }
  }

  function handleDropOnStage(stage: DealStage) {
    setDragOverStage(null);
    if (draggedDealId === null) return;
    const deal = deals.find((d) => d.id === draggedDealId);
    setDraggedDealId(null);
    if (deal) {
      void moveStage(deal, stage);
    }
  }

  const lostDeals = filtered.filter((d) => d.stage === "lost");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Pipeline"
        description="Drag cards across stages or click any deal to inspect details."
        actions={
          <button
            type="button"
            onClick={() => void openCreateModal()}
            className={BUTTON_PRIMARY_CLASS}
          >
            <PlusIcon className="h-4 w-4" />
            <span>New Deal</span>
          </button>
        }
      />

      <RevealOnScroll delayMs={40}>
        <section
          aria-label="Pipeline metrics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <StatCard
            label="Total Pipeline"
            value={formatCurrency(String(totalPipeline))}
          />
          <StatCard label="Deals" value={filtered.length} />
          <StatCard
            label="Closing This Month"
            value={`${closingThisMonth} deals`}
            tone={closingThisMonth > 0 ? "warning" : "default"}
          />
          <StatCard label="Win Rate" value={`${winRate}%`} tone="success" />
        </section>
      </RevealOnScroll>

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Pipeline views"
            className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === "board"}
              onClick={() => setView("board")}
              className={`cf-press rounded-md px-3 py-1.5 text-xs font-medium ${
                view === "board"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Board
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "table"}
              onClick={() => setView("table")}
              className={`cf-press rounded-md px-3 py-1.5 text-xs font-medium ${
                view === "table"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Table
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by stage"
              value={stageFilter}
              onChange={(e) =>
                setStageFilter(e.target.value as DealStage | "all")
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="all">All stages</option>
              {DEAL_STAGES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort deals"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="close">Sort: Close date</option>
              <option value="amount">Sort: Amount</option>
              <option value="title">Sort: Title</option>
              <option value="stage">Sort: Stage</option>
            </select>

            <div className="relative w-full sm:w-60">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder="Search deals or accounts…"
                aria-label="Search deals"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleSaveView()}
              disabled={savingView}
              className="cf-press inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
            >
              <BookmarkIcon className="h-3.5 w-3.5" />
              <span>Save View</span>
            </button>
          </div>
        </div>
      </Card>

      {error && <AlertBanner message={error} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((c) => (
            <div
              key={c}
              className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-100/70 p-3"
            >
              <div className="h-5 w-24 animate-pulse rounded bg-slate-200" />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ))}
        </div>
      ) : view === "board" ? (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STAGE_ORDER.map((stage) => {
              const stageDeals = filtered.filter((d) => d.stage === stage);
              const stageTotal = stageDeals.reduce(
                (s, d) => s + Number(d.amount),
                0,
              );
              const isDropTarget = dragOverStage === stage;
              return (
                <section
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStage !== stage) setDragOverStage(stage);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage) setDragOverStage(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnStage(stage);
                  }}
                  className={`flex flex-col gap-3 rounded-xl border p-3 transition-colors ${
                    isDropTarget
                      ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20"
                      : "border-slate-200 bg-slate-100/70"
                  }`}
                >
                  <div className="flex items-center justify-between px-1 py-0.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${STAGE_DOT[stage]}`}
                        aria-hidden="true"
                      />
                      <h2 className="text-sm font-semibold text-slate-900">
                        {STAGE_LABEL[stage]}
                      </h2>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200 tabular-nums">
                        {stageDeals.length}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-600 tabular-nums">
                      {formatCurrency(String(stageTotal))}
                    </span>
                  </div>

                  <div className="flex min-h-[120px] flex-col gap-2.5">
                    {stageDeals.map((deal) => (
                      <article
                        key={deal.id}
                        draggable
                        onDragStart={() => setDraggedDealId(deal.id)}
                        onDragEnd={() => {
                          setDraggedDealId(null);
                          setDragOverStage(null);
                        }}
                        className={`group rounded-lg border bg-white p-3.5 shadow-xs transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md ${
                          draggedDealId === deal.id
                            ? "scale-[0.98] opacity-50 ring-2 ring-blue-400"
                            : "border-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => setSelectedDeal(deal)}
                              className="block w-full truncate text-left text-sm font-semibold text-slate-900 hover:text-blue-600"
                            >
                              {deal.title}
                            </button>
                            <Link
                              href={`/customers/${deal.customer_id}`}
                              className="mt-0.5 block truncate text-xs font-medium text-blue-600 hover:underline"
                            >
                              {customerName(deal.customer_id)}
                            </Link>
                          </div>
                          <span
                            className="shrink-0 cursor-grab text-slate-300 group-hover:text-slate-400"
                            title="Drag to move stage"
                          >
                            <GripVerticalIcon className="h-4 w-4" />
                          </span>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                          <span className="text-sm font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(deal.amount)}
                          </span>
                          <div className="flex items-center gap-2">
                            {deal.expected_close_date && (
                              <span className="text-xs text-slate-500 tabular-nums">
                                {deal.expected_close_date}
                              </span>
                            )}
                            <div
                              title={customerName(deal.customer_id)}
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[10px] font-semibold text-blue-700"
                            >
                              {ownerInitials(customerName(deal.customer_id))}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                          <select
                            aria-label={`Stage for ${deal.title}`}
                            value={deal.stage}
                            onChange={(e) =>
                              void moveStage(deal, e.target.value as DealStage)
                            }
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
                          >
                            {DEAL_STAGES.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingDeal(deal)}
                              className="cf-press rounded px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(deal)}
                              className="cf-press rounded px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                    {stageDeals.length === 0 && (
                      <div className="rounded-lg border border-dashed border-slate-300 bg-white/60 py-8 text-center text-xs text-slate-400">
                        Drop deal here
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {draggedDealId !== null && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverStage("lost");
              }}
              onDragLeave={() => setDragOverStage(null)}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOnStage("lost");
              }}
              className={`rounded-xl border-2 border-dashed p-4 text-center text-sm font-medium transition-colors ${
                dragOverStage === "lost"
                  ? "border-rose-500 bg-rose-50 text-rose-700"
                  : "border-slate-300 bg-white text-slate-500"
              }`}
            >
              Drop here to mark deal as Closed Lost
            </div>
          )}
        </>
      ) : (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState
              title="No deals found"
              description="Adjust your filters or create a new deal."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Title</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Stage</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3">Close Date</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filtered.map((deal) => (
                    <tr key={deal.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        <button
                          type="button"
                          onClick={() => setSelectedDeal(deal)}
                          className="text-left hover:text-blue-600 hover:underline"
                        >
                          {deal.title}
                        </button>
                      </td>
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/customers/${deal.customer_id}`}
                          className="text-blue-600 hover:underline"
                        >
                          {customerName(deal.customer_id)}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                            DEAL_STAGES.find((s) => s.value === deal.stage)
                              ?.badgeClass ?? ""
                          }`}
                        >
                          {STAGE_LABEL[deal.stage]}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(deal.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 tabular-nums">
                        {deal.expected_close_date ?? "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingDeal(deal)}
                            className="rounded px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(deal)}
                            className="rounded px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {lostDeals.length > 0 && view === "board" && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-700">
            Closed Lost ({lostDeals.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {lostDeals.map((deal) => (
              <article
                key={deal.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white/80 p-3.5 opacity-80"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedDeal(deal)}
                    className="text-left text-sm font-medium text-slate-900 hover:text-blue-600"
                  >
                    {deal.title}
                  </button>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {customerName(deal.customer_id)}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                  <span className="text-sm font-semibold text-slate-700 tabular-nums">
                    {formatCurrency(deal.amount)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingDeal(deal)}
                      className="rounded px-2 py-0.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(deal)}
                      className="rounded px-2 py-0.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Slide-over Deal Detail Drawer */}
      {selectedDeal && (
        <div
          className="animate-cf-fade-in fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-deal-title"
          onClick={() => setSelectedDeal(null)}
        >
          <aside
            className="animate-cf-slide-right flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <span className="font-mono text-xs text-slate-400">
                  Deal #{selectedDeal.id}
                </span>
                <h2
                  id="drawer-deal-title"
                  className="truncate text-lg font-semibold text-slate-900"
                >
                  {selectedDeal.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDeal(null)}
                aria-label="Close drawer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <div className="text-xs font-medium text-slate-500">Value</div>
                  <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(selectedDeal.amount)}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">
                    Expected Close
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-900 tabular-nums">
                    {selectedDeal.expected_close_date ?? "Not set"}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="drawer-stage"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Stage
                </label>
                <select
                  id="drawer-stage"
                  value={selectedDeal.stage}
                  onChange={(e) =>
                    void moveStage(selectedDeal, e.target.value as DealStage)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                >
                  {DEAL_STAGES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Customer
                </div>
                <Link
                  href={`/customers/${selectedDeal.customer_id}`}
                  className="mt-1.5 flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-blue-600 hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <span>{customerName(selectedDeal.customer_id)}</span>
                  <span className="text-xs text-slate-400">Open profile →</span>
                </Link>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Notes
                </div>
                <p className="mt-1.5 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-700">
                  {selectedDeal.notes || "No notes added to this deal yet."}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/attachments?entity_type=deal&entity_id=${selectedDeal.id}`}
                  className={BUTTON_SECONDARY_CLASS}
                >
                  <PaperclipIcon className="h-4 w-4" />
                  <span>Attachments</span>
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent("cf:open-quick-interaction", {
                        detail: { customerId: selectedDeal.customer_id },
                      }),
                    )
                  }
                  className={BUTTON_SECONDARY_CLASS}
                >
                  Log Interaction
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-6 py-4">
              <button
                type="button"
                onClick={() => void handleDelete(selectedDeal)}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-100"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => {
                  const deal = selectedDeal;
                  setSelectedDeal(null);
                  setEditingDeal(deal);
                }}
                className={BUTTON_PRIMARY_CLASS}
              >
                Edit Deal
              </button>
            </div>
          </aside>
        </div>
      )}

      {showCreateForm && (
        <div
          className="animate-cf-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-deal-title"
          onClick={() => setShowCreateForm(false)}
        >
          <div
            className="animate-cf-scale-in w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="create-deal-title"
                className="text-base font-semibold text-slate-900"
              >
                Create Deal
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            {customersLoading ? (
              <p className="text-sm text-slate-500">Loading customers…</p>
            ) : customers.length === 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600">
                  No customers found. Create at least one customer before adding
                  a deal.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void openCreateModal()}
                    className={BUTTON_SECONDARY_CLASS}
                  >
                    Retry
                  </button>
                  <Link href="/customers/new" className={BUTTON_PRIMARY_CLASS}>
                    Create Customer
                  </Link>
                </div>
              </div>
            ) : (
              <DealForm
                customers={customers}
                submitLabel="Save Deal"
                onSubmit={handleCreate}
                onCancel={() => setShowCreateForm(false)}
              />
            )}
          </div>
        </div>
      )}

      {editingDeal && (
        <div
          className="animate-cf-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-deal-title"
          onClick={() => setEditingDeal(null)}
        >
          <div
            className="animate-cf-scale-in w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="edit-deal-title"
                className="text-base font-semibold text-slate-900"
              >
                Edit Deal
              </h2>
              <button
                type="button"
                onClick={() => setEditingDeal(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <DealForm
              customers={customers}
              initialDeal={editingDeal}
              submitLabel="Save Changes"
              onSubmit={(p) => handleUpdate(editingDeal.id, p)}
              onCancel={() => setEditingDeal(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
