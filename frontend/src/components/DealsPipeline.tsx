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

function ownerInitials(name?: string | null) {
  if (!name) return "?";
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
}

const STAGE_ORDER: DealStage[] = ["qualified", "proposal", "negotiation", "won"];

const STAGE_LABEL: Record<DealStage, string> = {
  qualified: "Qualified",
  proposal: "Proposal sent",
  negotiation: "Negotiation",
  won: "Closed won",
  lost: "Lost",
};

const STAGE_DOT: Record<DealStage, string> = {
  qualified: "bg-light-outline dark:bg-dark-outline",
  proposal: "bg-brand-blue",
  negotiation: "bg-light-warning dark:bg-dark-warning",
  won: "bg-light-success dark:bg-dark-success",
  lost: "bg-light-error dark:bg-dark-error",
};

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

  const lostDeals = filtered.filter((d) => d.stage === "lost");

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <main className="flex-1 p-gutter-lg pb-24 flex flex-col gap-gutter-lg max-w-[1440px] w-full mx-auto">
        {/* KPI Summary Strip */}
        <section aria-label="Pipeline metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          <article className="h-full p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_1px_3px_rgba(17,19,27,0.06),0_1px_2px_rgba(17,19,27,0.04)] flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Total pipeline</span>
              <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary" aria-hidden="true">account_balance_wallet</span>
            </div>
            <div className="flex items-center justify-between gap-gutter-sm min-w-0">
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">{formatCurrency(String(totalPipeline))}</span>
            </div>
          </article>
          <article className="h-full p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_1px_3px_rgba(17,19,27,0.06),0_1px_2px_rgba(17,19,27,0.04)] flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Deals</span>
              <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary" aria-hidden="true">handshake</span>
            </div>
            <div className="flex items-center justify-between gap-gutter-sm min-w-0">
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">{filtered.length}</span>
            </div>
          </article>
          <article className="h-full p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_1px_3px_rgba(17,19,27,0.06),0_1px_2px_rgba(17,19,27,0.04)] flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Closing this month</span>
              <span className="material-symbols-outlined text-[18px] text-light-warning dark:text-dark-warning" aria-hidden="true">event</span>
            </div>
            <div className="flex items-center justify-between gap-gutter-sm min-w-0">
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {filtered.filter((d) => d.expected_close_date && new Date(d.expected_close_date) <= new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)).length} deals
              </span>
            </div>
          </article>
          <article className="h-full p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_1px_3px_rgba(17,19,27,0.06),0_1px_2px_rgba(17,19,27,0.04)] flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Win rate</span>
              <span className="material-symbols-outlined text-[18px] text-light-success dark:text-dark-success" aria-hidden="true">verified</span>
            </div>
            <div className="flex items-center justify-between gap-gutter-sm min-w-0">
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {filtered.length ? Math.round((filtered.filter((d) => d.stage === "won").length / filtered.length) * 1000) / 10 : 0}%
              </span>
            </div>
          </article>
        </section>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div role="tablist" aria-label="Pipeline views" className="inline-flex items-center gap-gutter-xs p-1 rounded bg-light-surface-container dark:bg-dark-surface-container-high">
            <button role="tab" aria-selected="true" className="inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface shadow-[0_1px_2px_rgba(17,19,27,0.06)]">
              <span className="material-symbols-outlined text-[18px] text-brand-blue dark:text-dark-primary" aria-hidden="true">view_kanban</span>
              <span className="font-label text-label-lg">Board</span>
            </button>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <input
              type="search"
              placeholder="Search deals or accounts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-64 pl-3 pr-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-colors duration-state-change"
            />
            <button
              onClick={() => setShowCreateForm(true)}
              className="inline-flex items-center justify-center gap-gutter-xs h-9 px-gutter-md rounded bg-brand-blue text-light-on-primary shadow-[0_1px_2px_rgba(17,19,27,0.08)] hover:bg-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2 transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              <span className="font-label text-label-lg">New deal</span>
            </button>
          </div>
        </div>

        {error && <div className="rounded-lg bg-light-error-container dark:bg-dark-error-container px-3 py-2 text-sm text-light-on-error-container dark:text-dark-on-error-container">{error}</div>}

        {loading ? (
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Loading deals…</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-start">
            {STAGE_ORDER.map((stage) => {
              const stageDeals = filtered.filter((d) => d.stage === stage);
              const stageTotal = stageDeals.reduce((s, d) => s + Number(d.amount), 0);
              return (
                <div key={stage} className="flex flex-col gap-gutter-sm p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="flex items-center justify-between px-gutter-xs py-1">
                    <div className="flex items-center gap-gutter-xs">
                      <span className={`w-2 h-2 rounded-full ${STAGE_DOT[stage]}`} aria-hidden="true"></span>
                      <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">{STAGE_LABEL[stage]}</h2>
                    </div>
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {stageDeals.length} • {formatCurrency(String(stageTotal))}
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-sm">
                    {stageDeals.map((deal) => (
                      <article
                        key={deal.id}
                        className="p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_1px_3px_rgba(17,19,27,0.06)] hover:border-brand-blue/50 hover:shadow-[0_6px_16px_rgba(17,19,27,0.08)] transition-colors duration-state-change flex flex-col gap-gutter-sm"
                      >
                        <div className="flex items-start justify-between gap-gutter-xs">
                          <div>
                            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">{deal.title}</h3>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{customerName(deal.customer_id)}</p>
                          </div>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">#{deal.id}</span>
                        </div>
                        <div className="flex items-center justify-between pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                          <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">{formatCurrency(deal.amount)}</span>
                          <div className="flex items-center gap-gutter-xs">
                            {deal.expected_close_date && (
                              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{deal.expected_close_date}</span>
                            )}
                            <div role="img" aria-label={customerName(deal.customer_id)} className="w-6 h-6 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                              <span className="font-label text-label-md">{ownerInitials(customerName(deal.customer_id))}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-1 flex-wrap">
                          {DEAL_STAGES.filter((s) => s.value !== deal.stage).map((s) => (
                            <button
                              key={s.value}
                              onClick={() => moveStage(deal, s.value)}
                              className="text-[10px] px-2 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                            >
                              → {s.label}
                            </button>
                          ))}
                          <button
                            onClick={() => setEditingDeal(deal)}
                            className="text-[10px] px-2 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(deal.id)}
                            className="text-[10px] px-2 py-0.5 rounded border border-light-error-container dark:border-dark-error-container text-light-error dark:text-dark-error hover:bg-light-error-container dark:hover:bg-dark-error-container"
                          >
                            Delete
                          </button>
                        </div>
                      </article>
                    ))}
                    {stageDeals.length === 0 && (
                      <div className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant text-center py-6 border border-dashed border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                        No deals
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {lostDeals.length > 0 && (
          <section className="mt-2">
            <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface mb-2">Lost</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              {lostDeals.map((deal) => (
                <article key={deal.id} className="p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_1px_3px_rgba(17,19,27,0.06)] flex flex-col gap-gutter-sm opacity-60">
                  <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">{deal.title}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{customerName(deal.customer_id)}</p>
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">{formatCurrency(deal.amount)}</span>
                </article>
              ))}
            </div>
          </section>
        )}

        {showCreateForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/40 dark:bg-dark-scrim/40">
            <div className="w-full max-w-md p-6 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_20px_40px_-8px_rgba(17,19,27,0.20)]">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface mb-4">Create deal</h2>
              <DealForm customers={customers} submitLabel="Save deal" onSubmit={handleCreate} onCancel={() => setShowCreateForm(false)} />
            </div>
          </div>
        )}

        {editingDeal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/40 dark:bg-dark-scrim/40">
            <div className="w-full max-w-md p-6 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_20px_40px_-8px_rgba(17,19,27,0.20)]">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface mb-4">Edit deal</h2>
              <DealForm customers={customers} initialDeal={editingDeal} submitLabel="Save changes" onSubmit={(p) => handleUpdate(editingDeal.id, p)} onCancel={() => setEditingDeal(null)} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}