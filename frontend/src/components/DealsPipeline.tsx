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

export function DealsPipeline() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);

  const reloadDeals = useCallback(async () => {
    try {
      const res = await listDeals({ search, limit: 100, offset: 0 });
      setDeals(res.items);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load deals.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      Promise.all([
        listDeals({ search, limit: 100, offset: 0 }),
        listCustomers({ limit: 100, offset: 0 }),
      ])
        .then(([dealsRes, customersRes]) => {
          if (!active) return;
          setDeals(dealsRes.items);
          setCustomers(customersRes.items);
          setError(null);
        })
        .catch((err) => {
          if (!active) return;
          setError(
            err instanceof Error
              ? err.message
              : "Could not reach the FastAPI backend.",
          );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search]);

  async function handleCreate(payload: DealCreate) {
    await createDeal(payload);
    setShowCreateForm(false);
    await reloadDeals();
  }

  async function handleUpdate(payload: DealCreate) {
    if (!editingDeal) return;
    await updateDeal(editingDeal.id, payload);
    setEditingDeal(null);
    await reloadDeals();
  }

  async function handleStageChange(dealId: number, stage: DealStage) {
    setError(null);
    try {
      await updateDeal(dealId, { stage });
      await reloadDeals();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update stage.");
    }
  }

  async function handleDelete(deal: Deal) {
    const confirmed = window.confirm(`Delete deal "${deal.title}"?`);
    if (!confirmed) return;

    setError(null);
    try {
      await deleteDeal(deal.id);
      await reloadDeals();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete deal.");
    }
  }

  const openPipelineValue = deals
    .filter((d) => d.stage !== "won" && d.stage !== "lost")
    .reduce((sum, d) => sum + Number(d.amount), 0);
  const wonValue = deals
    .filter((d) => d.stage === "won")
    .reduce((sum, d) => sum + Number(d.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Sales Pipeline
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track opportunities across stages with exact PostgreSQL{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
              NUMERIC
            </code>{" "}
            amounts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingDeal(null);
            setShowCreateForm((prev) => !prev);
          }}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-blue-700"
        >
          {showCreateForm ? "Close Form" : "+ New Deal"}
        </button>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Open Pipeline
          </div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {formatCurrency(openPipelineValue)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Won Revenue
          </div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700">
            {formatCurrency(wonValue)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Total Deals
          </div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {deals.length}
          </div>
        </div>
      </section>

      {showCreateForm && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs">
          <h2 className="mb-4 text-lg font-medium text-slate-900 dark:text-slate-100">
            Create Deal
          </h2>
          {customers.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Create at least one customer first on{" "}
              <Link
                href="/customers/new"
                className="font-medium text-blue-600 hover:underline"
              >
                New Customer
              </Link>{" "}
              before logging a deal.
            </p>
          ) : (
            <DealForm
              customers={customers}
              submitLabel="Create Deal"
              onSubmit={handleCreate}
              onCancel={() => setShowCreateForm(false)}
            />
          )}
        </section>
      )}

      {editingDeal && (
        <section className="rounded-xl border border-blue-200 bg-white dark:bg-slate-900 p-6 shadow-xs">
          <h2 className="mb-4 text-lg font-medium text-slate-900 dark:text-slate-100">
            Edit Deal: {editingDeal.title}
          </h2>
          <DealForm
            key={editingDeal.id}
            customers={customers}
            initialDeal={editingDeal}
            submitLabel="Save Changes"
            onSubmit={handleUpdate}
            onCancel={() => setEditingDeal(null)}
          />
        </section>
      )}

      <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xs">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search deal title, customer, or company..."
          aria-label="Search deals"
          className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 sm:w-80"
        />
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {deals.length} shown
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading deals pipeline...
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {DEAL_STAGES.map((column) => {
            const columnDeals = deals.filter((d) => d.stage === column.value);
            const columnTotal = columnDeals.reduce(
              (sum, d) => sum + Number(d.amount),
              0,
            );

            return (
              <section
                key={column.value}
                className={`flex flex-col rounded-xl border border-slate-200 dark:border-slate-700 border-t-4 bg-slate-50 dark:bg-slate-800/70 p-3 ${column.columnBorderClass}`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {column.label}
                    </h2>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {formatCurrency(columnTotal)}
                    </div>
                  </div>
                  <span className="rounded-full bg-white dark:bg-slate-900 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300 ring-1 ring-slate-200">
                    {columnDeals.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {columnDeals.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-white dark:bg-slate-900/60 p-4 text-center text-xs text-slate-400">
                      No deals
                    </div>
                  ) : (
                    columnDeals.map((deal) => (
                      <article
                        key={deal.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 shadow-xs"
                      >
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {deal.title}
                        </div>
                        <div className="mt-1 text-base font-semibold text-slate-800">
                          {formatCurrency(deal.amount)}
                        </div>
                        <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          <Link
                            href={`/customers/${deal.customer.id}`}
                            className="font-medium text-blue-600 hover:underline"
                          >
                            {deal.customer.name}
                          </Link>
                          {deal.customer.company
                            ? ` · ${deal.customer.company}`
                            : ""}
                        </div>
                        {deal.expected_close_date && (
                          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Close: {deal.expected_close_date}
                          </div>
                        )}

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                          <select
                            aria-label={`Stage for ${deal.title}`}
                            value={deal.stage}
                            onChange={(e) =>
                              void handleStageChange(
                                deal.id,
                                e.target.value as DealStage,
                              )
                            }
                            className="rounded-md border border-slate-300 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-700 dark:text-slate-300 focus:border-blue-600 focus:outline-none"
                          >
                            {DEAL_STAGES.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setShowCreateForm(false);
                                setEditingDeal(deal);
                              }}
                              className="rounded px-1.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(deal)}
                              className="rounded px-1.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
