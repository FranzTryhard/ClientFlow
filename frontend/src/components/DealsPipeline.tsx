"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DealForm } from "@/components/DealForm";
import { loadAuthToken } from "@/lib/api";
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
  qualified: "bg-light-outline dark:bg-dark-outline",
  proposal: "bg-brand-blue",
  negotiation: "bg-light-warning dark:bg-dark-warning",
  won: "bg-light-success dark:bg-dark-success",
  lost: "bg-light-error dark:bg-dark-error",
};

const STAGE_ORDER: DealStage[] = ["qualified", "proposal", "negotiation", "won"];

function ownerInitials(name?: string | null) {
  if (!name) return "?";
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
}

function SkeletonCard() {
  return (
    <div className="p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_1px_3px_rgba(17,19,27,0.06)] flex flex-col gap-gutter-sm animate-pulse">
      <div className="h-4 w-3/4 rounded bg-light-surface-container dark:bg-dark-surface-container-high" />
      <div className="h-3 w-1/2 rounded bg-light-surface-container dark:bg-dark-surface-container-high" />
      <div className="flex items-center justify-between pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
        <div className="h-4 w-20 rounded bg-light-surface-container dark:bg-dark-surface-container-high" />
        <div className="h-4 w-16 rounded bg-light-surface-container dark:bg-dark-surface-container-high" />
      </div>
    </div>
  );
}

export function DealsPipeline() {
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

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, c] = await Promise.all([listDeals({ limit: 100 }), listCustomers({ limit: 100 })]);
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

  const filtered = useMemo(() => {
    let out = deals.filter((d) => {
      if (stageFilter !== "all" && d.stage !== stageFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return d.title.toLowerCase().includes(q) || customerName(d.customer_id).toLowerCase().includes(q);
    });
    out = [...out].sort((a, b) => {
      if (sortKey === "title") return a.title.localeCompare(b.title);
      if (sortKey === "amount") return Number(b.amount) - Number(a.amount);
      if (sortKey === "stage") return STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage);
      // close
      const da = a.expected_close_date ? new Date(a.expected_close_date).getTime() : Infinity;
      const db = b.expected_close_date ? new Date(b.expected_close_date).getTime() : Infinity;
      return da - db;
    });
    return out;
  }, [deals, search, stageFilter, sortKey, customers]);

  const totalPipeline = filtered.reduce((s, d) => s + Number(d.amount), 0);
  const wonCount = filtered.filter((d) => d.stage === "won").length;
  const closingThisMonth = filtered.filter((d) => {
    if (!d.expected_close_date) return false;
    const dd = new Date(d.expected_close_date);
    const now = new Date();
    return dd.getFullYear() === now.getFullYear() && dd.getMonth() === now.getMonth();
  }).length;
  const winRate = filtered.length ? Math.round((wonCount / filtered.length) * 1000) / 10 : 0;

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
    <div className="flex flex-col gap-gutter-lg">
      {/* KPI Summary Strip */}
      <section aria-label="Pipeline metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        {[
          { label: "Total pipeline", value: formatCurrency(String(totalPipeline)), icon: "account_balance_wallet", tone: "text-light-primary dark:text-dark-primary" },
          { label: "Deals", value: String(filtered.length), icon: "handshake", tone: "text-light-primary dark:text-dark-primary" },
          { label: "Closing this month", value: `${closingThisMonth} deals`, icon: "event", tone: "text-light-warning dark:text-dark-warning" },
          { label: "Win rate", value: `${winRate}%`, icon: "verified", tone: "text-light-success dark:text-dark-success" },
        ].map((k) => (
          <article key={k.label} className="h-full p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_1px_3px_rgba(17,19,27,0.06),0_1px_2px_rgba(17,19,27,0.04)] flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{k.label}</span>
              <span className={`w-2 h-2 rounded-full ${k.tone.replace('text-','bg-')}`} aria-hidden="true" />
            </div>
            <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">{k.value}</span>
          </article>
        ))}
      </section>

      {/* Toolbar */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div role="tablist" aria-label="Pipeline views" className="inline-flex items-center gap-gutter-xs p-1 rounded bg-light-surface-container dark:bg-dark-surface-container-high">
            <button role="tab" aria-selected={view === "board"} onClick={() => setView("board")} className={`inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue transition-colors duration-state-change ${view === "board" ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface shadow-[0_1px_2px_rgba(17,19,27,0.06)]" : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"}`}>
              <span className="font-label text-label-lg">Board</span>
            </button>
            <button role="tab" aria-selected={view === "table"} onClick={() => setView("table")} className={`inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue transition-colors duration-state-change ${view === "table" ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface shadow-[0_1px_2px_rgba(17,19,27,0.06)]" : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"}`}>
              <span className="font-label text-label-lg">Table</span>
            </button>
          </div>

          <div className="flex items-center gap-gutter-sm flex-wrap">
            <label className="flex items-center gap-gutter-xs">
              <span className="sr-only">Filter by stage</span>
              <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value as DealStage | "all")} className="h-9 px-3 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20">
                <option value="all">All stages</option>
                {DEAL_STAGES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-gutter-xs">
              <span className="sr-only">Sort by</span>
              <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} className="h-9 px-3 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20">
                <option value="close">Close date</option>
                <option value="amount">Amount</option>
                <option value="title">Title</option>
                <option value="stage">Stage</option>
              </select>
            </label>
            <input type="search" placeholder="Search deals or accounts..." value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 w-56 pl-3 pr-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-colors duration-state-change" />
            <button onClick={async () => { setCustomersLoading(true); loadAuthToken(); try { const c = await listCustomers({ limit: 100 }); console.log('customers fetched', c); setCustomers(c.items || []); } catch (e) { console.error('listCustomers failed', e); setCustomers([]); } finally { setCustomersLoading(false); setShowCreateForm(true); } }} className="inline-flex items-center justify-center gap-gutter-xs h-9 px-gutter-md rounded bg-brand-blue text-light-on-primary shadow-[0_1px_2px_rgba(17,19,27,0.08)] hover:bg-light-primary dark:hover:bg-dark-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2 transition-colors duration-state-change">
              <span className="font-label text-label-lg">+ New deal</span>
            </button>
          </div>
        </div>
      </section>

      {error && <div className="rounded-lg bg-light-error-container dark:bg-dark-error-container px-3 py-2 text-sm text-light-on-error-container dark:text-dark-on-error-container">{error}</div>}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-start">
          {[0,1,2,3].map((c) => (
            <div key={c} className="flex flex-col gap-gutter-sm p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
              <div className="h-5 w-24 rounded bg-light-surface-container dark:bg-dark-surface-container-high animate-pulse" />
              {[0,1,2].map((i) => <SkeletonCard key={i} />)}
            </div>
          ))}
        </div>
      ) : view === "board" ? (
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-start min-w-[900px] md:min-w-0">
            {STAGE_ORDER.map((stage) => {
              const stageDeals = filtered.filter((d) => d.stage === stage);
              const stageTotal = stageDeals.reduce((s, d) => s + Number(d.amount), 0);
              const meta = DEAL_STAGES.find((s) => s.value === stage)!;
              return (
                <div key={stage} className="flex flex-col gap-gutter-sm p-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="flex items-center justify-between px-gutter-xs py-1">
                    <div className="flex items-center gap-gutter-xs">
                      <span className={`w-2 h-2 rounded-full ${STAGE_DOT[stage]}`} aria-hidden="true" />
                      <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">{STAGE_LABEL[stage]}</h2>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${meta.badgeClass}`}>{stageDeals.length}</span>
                    </div>
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">{formatCurrency(String(stageTotal))}</span>
                  </div>
                  <div className="flex flex-col gap-gutter-sm">
                    {stageDeals.map((deal) => (
                      <article key={deal.id} className="group p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_1px_3px_rgba(17,19,27,0.06)] hover:border-brand-blue/50 hover:shadow-[0_6px_16px_rgba(17,19,27,0.08)] transition-all duration-state-change flex flex-col gap-gutter-sm">
                        <div className="flex items-start justify-between gap-gutter-xs">
                          <div className="min-w-0">
                            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">{deal.title}</h3>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">{customerName(deal.customer_id)}</p>
                          </div>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">#{deal.id}</span>
                        </div>
                        <div className="flex items-center justify-between pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                          <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">{formatCurrency(deal.amount)}</span>
                          <div className="flex items-center gap-gutter-xs">
                            {deal.expected_close_date && (
                              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{deal.expected_close_date}</span>
                            )}
                            <div role="img" aria-label={customerName(deal.customer_id)} className="w-6 h-6 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                              <span className="font-label text-label-md">{ownerInitials(customerName(deal.customer_id))}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-1 flex-wrap opacity-0 group-hover:opacity-100 transition-opacity duration-state-change">
                          {DEAL_STAGES.filter((s) => s.value !== deal.stage).map((s) => (
                            <button key={s.value} onClick={() => moveStage(deal, s.value)} className="text-[10px] px-2 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high">
                              → {s.label}
                            </button>
                          ))}
                          <button onClick={() => setEditingDeal(deal)} className="text-[10px] px-2 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high">Edit</button>
                          <button onClick={() => handleDelete(deal.id)} className="text-[10px] px-2 py-0.5 rounded border border-light-error-container dark:border-dark-error-container text-light-error dark:text-dark-error hover:bg-light-error-container dark:hover:bg-dark-error-container">Delete</button>
                        </div>
                      </article>
                    ))}
                    {stageDeals.length === 0 && (
                      <div className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant text-center py-8 border border-dashed border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                        No deals
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-light-outline-variant dark:border-dark-outline-variant">
          <table className="min-w-full text-sm">
            <thead className="bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <tr>
                <th className="text-left px-4 py-2 font-label text-label-md">Title</th>
                <th className="text-left px-4 py-2 font-label text-label-md">Account</th>
                <th className="text-left px-4 py-2 font-label text-label-md">Stage</th>
                <th className="text-right px-4 py-2 font-label text-label-md">Amount</th>
                <th className="text-left px-4 py-2 font-label text-label-md">Close date</th>
                <th className="text-left px-4 py-2 font-label text-label-md">Owner</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((deal) => (
                <tr key={deal.id} className="border-t border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low">
                  <td className="px-4 py-2 font-title text-title-md text-light-on-surface dark:text-dark-on-surface">{deal.title}</td>
                  <td className="px-4 py-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">{customerName(deal.customer_id)}</td>
                  <td className="px-4 py-2">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${DEAL_STAGES.find((s) => s.value === deal.stage)?.badgeClass ?? ""}`}>{STAGE_LABEL[deal.stage]}</span>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums font-label text-label-lg">{formatCurrency(deal.amount)}</td>
                  <td className="px-4 py-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">{deal.expected_close_date ?? "—"}</td>
                  <td className="px-4 py-2">
                    <div className="w-6 h-6 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                      <span className="font-label text-label-md">{ownerInitials(customerName(deal.customer_id))}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <button onClick={() => setEditingDeal(deal)} className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface mr-2">Edit</button>
                    <button onClick={() => handleDelete(deal.id)} className="text-xs text-light-error dark:text-dark-error hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">No deals</td></tr>
              )}
            </tbody>
          </table>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/40 dark:bg-dark-scrim/40 p-4">
          <div className="w-full max-w-md p-6 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_20px_40px_-8px_rgba(17,19,27,0.20)]">
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface mb-4">Create deal</h2>
            {customersLoading ? (
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Loading customers…</p>
            ) : customers.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">No customers found. Make sure you are logged in and have created at least one customer.</p>
                <div className="flex gap-2">
                  <button onClick={async () => { setCustomersLoading(true); loadAuthToken(); try { const c = await listCustomers({ limit: 100 }); setCustomers(c.items || []); } catch (e) { console.error(e); } finally { setCustomersLoading(false); } }} className="inline-flex items-center justify-center h-9 px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant text-sm font-medium hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high">Retry</button>
                  <a href="/customers/new" className="inline-flex items-center justify-center h-9 px-gutter-md rounded bg-brand-blue text-light-on-primary text-sm font-medium hover:bg-light-primary dark:hover:bg-dark-primary">Create customer</a>
                </div>
              </div>
            ) : (
              <DealForm customers={customers} submitLabel="Save deal" onSubmit={handleCreate} onCancel={() => setShowCreateForm(false)} />
            )}
          </div>
        </div>
      )}

      {editingDeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/40 dark:bg-dark-scrim/40 p-4">
          <div className="w-full max-w-md p-6 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-[0_20px_40px_-8px_rgba(17,19,27,0.20)]">
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface mb-4">Edit deal</h2>
            <DealForm customers={customers} initialDeal={editingDeal} submitLabel="Save changes" onSubmit={(p) => handleUpdate(editingDeal.id, p)} onCancel={() => setEditingDeal(null)} />
          </div>
        </div>
      )}
    </div>
  );
}