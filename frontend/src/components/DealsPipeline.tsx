"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DealForm } from "@/components/DealForm";
import {
  createDeal,
  deleteDeal,
  listCustomers,
  listDeals,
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

const STAGE_META: Record<DealStage, { label: string; color: string; dot: string }> = {
  qualified: { label: "Qualified", color: "bg-light-outline dark:bg-dark-outline", dot: "bg-light-outline dark:bg-dark-outline" },
  proposal: { label: "Proposal sent", color: "bg-brand-blue", dot: "bg-brand-blue" },
  negotiation: { label: "Negotiation", color: "bg-light-warning dark:bg-dark-warning", dot: "bg-light-warning dark:bg-dark-warning" },
  won: { label: "Closed won", color: "bg-light-success dark:bg-dark-success", dot: "bg-light-success dark:bg-dark-success" },
  lost: { label: "Lost", color: "bg-light-error dark:bg-dark-error", dot: "bg-light-error dark:bg-dark-error" },
};

function ownerInitials(name?: string | null) {
  if (!name) return "?";
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
}

export function DealsPipeline() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, c] = await Promise.all([listDeals({ limit: 200 }), listCustomers({ limit: 200 })]);
      setDeals(d.items);
      setCustomers(c.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load deals");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const customerName = (id: number) => customers.find((c) => c.id === id)?.name ?? `#${id}`;

  const filtered = deals.filter((d) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return d.title.toLowerCase().includes(q) || customerName(d.customer_id).toLowerCase().includes(q);
  });

  const totalPipeline = filtered.reduce((s, d) => s + Number(d.amount), 0);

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

  async function handleDelete(id: number) {
    await deleteDeal(id);
    await refresh();
  }

  async function moveStage(deal: Deal, stage: DealStage) {
    await updateDeal(deal.id, { stage });
    await refresh();
  }

  const stages: DealStage[] = ["qualified", "proposal", "negotiation", "won"];

  return (
    <div className="flex flex-col gap-6">
      {/* KPI strip */}
      <section aria-label="Pipeline metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500 dark:text-slate-400">Total pipeline</span>
            <span className="material-symbols-outlined text-blue-600">account_balance_wallet</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-2xl font-semibold tabular-nums">{formatCurrency(String(totalPipeline))}</span>
          </div>
        </article>
        <article className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500 dark:text-slate-400">Deals</span>
            <span className="material-symbols-outlined text-blue-600">handshake</span>
          </div>
          <span className="text-2xl font-semibold tabular-nums">{filtered.length}</span>
        </article>
        <article className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500 dark:text-slate-400">Won</span>
            <span className="material-symbols-outlined text-emerald-600">verified</span>
          </div>
          <span className="text-2xl font-semibold tabular-nums">{filtered.filter((d) => d.stage === "won").length}</span>
        </article>
        <article className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500 dark:text-slate-400">Open tasks</span>
            <span className="material-symbols-outlined text-amber-600">check_box</span>
          </div>
          <span className="text-2xl font-semibold tabular-nums">—</span>
        </article>
      </section>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <input
            type="search"
            placeholder="Search deals or accounts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-64 pl-3 pr-3 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="inline-flex items-center gap-1 h-9 px-4 rounded bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          New deal
        </button>
      </div>

      {error && <div className="rounded-lg bg-red-50 dark:bg-red-900/30 px-3 py-2 text-sm text-red-600">{error}</div>}

      {loading ? (
        <p className="text-sm text-slate-500">Loading deals…</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
          {stages.map((stage) => {
            const stageDeals = filtered.filter((d) => d.stage === stage);
            const stageTotal = stageDeals.reduce((s, d) => s + Number(d.amount), 0);
            return (
              <div key={stage} className="flex flex-col gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between px-1 py-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${STAGE_META[stage].dot}`} />
                    <h2 className="text-sm font-semibold">{STAGE_META[stage].label}</h2>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {stageDeals.length} • {formatCurrency(String(stageTotal))}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  {stageDeals.map((deal) => (
                    <article
                      key={deal.id}
                      className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm hover:border-blue-500/50 transition-colors flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold">{deal.title}</h3>
                          <p className="text-xs text-slate-500">{customerName(deal.customer_id)}</p>
                        </div>
                        <span className="text-xs text-slate-400 font-mono">#{deal.id}</span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                        <span className="text-sm font-medium tabular-nums">{formatCurrency(deal.amount)}</span>
                        <div className="flex items-center gap-2">
                          {deal.expected_close_date && (
                            <span className="text-xs text-slate-500">{deal.expected_close_date}</span>
                          )}
                          <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center text-xs font-medium">
                            {ownerInitials(customerName(deal.customer_id))}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-1 flex-wrap">
                        {DEAL_STAGES.filter((s) => s.value !== deal.stage).map((s) => (
                          <button
                            key={s.value}
                            onClick={() => moveStage(deal, s.value as DealStage)}
                            className="text-[10px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            → {STAGE_META[s.value as DealStage].label}
                          </button>
                        ))}
                        <button
                          onClick={() => setEditingDeal(deal)}
                          className="text-[10px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(deal.id)}
                          className="text-[10px] px-2 py-0.5 rounded border border-red-200 dark:border-red-900 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                  {stageDeals.length === 0 && (
                    <div className="text-xs text-slate-400 text-center py-6 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                      No deals
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreateForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md p-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl">
            <h2 className="text-lg font-semibold mb-4">Create deal</h2>
            <DealForm
              customers={customers}
              submitLabel="Create deal"
              onSubmit={handleCreate}
              onCancel={() => setShowCreateForm(false)}
            />
          </div>
        </div>
      )}

      {editingDeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md p-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl">
            <h2 className="text-lg font-semibold mb-4">Edit deal</h2>
            <DealForm
              customers={customers}
              initialDeal={editingDeal}
              submitLabel="Save changes"
              onSubmit={(p) => handleUpdate(editingDeal.id, p)}
              onCancel={() => setEditingDeal(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
