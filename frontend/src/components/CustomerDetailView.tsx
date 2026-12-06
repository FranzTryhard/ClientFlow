"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CustomerForm } from "@/components/CustomerForm";
import { useToast } from "@/components/Toaster";
import { useConfirm } from "@/components/ConfirmDialog";
import { DealForm } from "@/components/DealForm";
import {
  createDeal,
  createInteraction,
  deleteCustomer,
  deleteDeal,
  deleteInteraction,
  getCustomer,
  listDeals,
  listInteractions,
  updateCustomer,
  updateDeal,
} from "@/lib/api";
import type { Customer, CustomerCreate, CustomerStatus } from "@/types/customer";
import {
  DEAL_STAGES,
  formatCurrency,
  type Deal,
  type DealCreate,
  type DealStage,
} from "@/types/deal";
import type { Interaction, InteractionType } from "@/types/interaction";

const STATUS_BADGE: Record<CustomerStatus, string> = {
  lead: "bg-amber-50 text-amber-700 ring-amber-600/20",
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  inactive: "bg-slate-100 text-slate-600 dark:text-slate-400 ring-slate-500/20",
};

const INTERACTION_BADGE: Record<InteractionType, string> = {
  note: "bg-slate-100 text-slate-700 dark:text-slate-300 ring-slate-500/20",
  call: "bg-blue-50 text-blue-700 ring-blue-600/20",
  email: "bg-violet-50 text-violet-700 ring-violet-600/20",
  meeting: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
};

const TYPE_FILTERS: Array<{ value: InteractionType | ""; label: string }> = [
  { value: "", label: "All" },
  { value: "note", label: "Note" },
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
];

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function CustomerDetailView({ customerId }: { customerId: number }) {
  const router = useRouter();
  const toast = useToast();
const confirmDialog = useConfirm();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [totalInteractions, setTotalInteractions] = useState(0);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [showDealForm, setShowDealForm] = useState(false);
  const [typeFilter, setTypeFilter] = useState<InteractionType | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const [interactionType, setInteractionType] = useState<InteractionType>("note");
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [occurredAt, setOccurredAt] = useState("");
  const [savingInteraction, setSavingInteraction] = useState(false);
  const [interactionError, setInteractionError] = useState<string | null>(null);

  const loadData = useCallback(
    async (filter: InteractionType | "" = typeFilter) => {
      try {
        const [customerData, interactionsData, dealsData] = await Promise.all([
          getCustomer(customerId),
          listInteractions(customerId, { type: filter, limit: 50, offset: 0 }),
          listDeals({ customerId, limit: 50, offset: 0 }),
        ]);
        setCustomer(customerData);
        setInteractions(interactionsData.items);
        setTotalInteractions(interactionsData.total);
        setDeals(dealsData.items);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load customer details.",
        );
      } finally {
        setLoading(false);
      }
    },
    [customerId, typeFilter],
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      getCustomer(customerId),
      listInteractions(customerId, { type: typeFilter, limit: 50, offset: 0 }),
      listDeals({ customerId, limit: 50, offset: 0 }),
    ])
      .then(([customerData, interactionsData, dealsData]) => {
        if (!active) return;
        setCustomer(customerData);
        setInteractions(interactionsData.items);
        setTotalInteractions(interactionsData.total);
        setDeals(dealsData.items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load customer details.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [customerId, typeFilter]);

  async function handleUpdateCustomer(payload: CustomerCreate) {
    const updated = await updateCustomer(customerId, payload);
    setCustomer(updated);
    setEditing(false);
  }

  async function handleDeleteCustomer() {
    if (!customer) return;
    const confirmed = await confirmDialog.confirm({
      title: "Delete customer",
      message: `Delete "${customer.name}" and all logged deals and interactions? This cannot be undone.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return;

    try {
      await deleteCustomer(customerId);
      router.push("/customers");
      router.refresh();
      // Fallback in case client-side navigation is blocked
      setTimeout(() => {
        if (window.location.pathname !== "/customers") {
          window.location.assign("/customers");
        }
      }, 300);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete customer.");
    }
  }

  async function handleCreateDeal(payload: DealCreate) {
    await createDeal(payload);
    setShowDealForm(false);
    await loadData();
  }

  async function handleDealStageChange(dealId: number, stage: DealStage) {
    try {
      await updateDeal(dealId, { stage });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update deal stage.");
    }
  }

  async function handleDeleteDeal(dealId: number, title: string) {
    const confirmed = await confirmDialog.confirm({
      title: "Delete deal",
      message: `Delete deal "${title}"?`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await deleteDeal(dealId);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete deal.");
    }
  }

  async function handleCreateInteraction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInteractionError(null);
    setSavingInteraction(true);

    try {
      await createInteraction(customerId, {
        interaction_type: interactionType,
        summary: summary.trim(),
        details: details.trim() || null,
        occurred_at: occurredAt ? new Date(occurredAt).toISOString() : null,
      });
      setSummary("");
      setDetails("");
      setOccurredAt("");
      await loadData();
    } catch (err) {
      setInteractionError(
        err instanceof Error ? err.message : "Failed to log interaction.",
      );
    } finally {
      setSavingInteraction(false);
    }
  }

  async function handleDeleteInteraction(interactionId: number) {
    const confirmed = await confirmDialog.confirm({
      title: "Delete interaction",
      message: "Delete this interaction entry?",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return;

    try {
      await deleteInteraction(customerId, interactionId);
      await loadData();
    } catch (err) {
      setInteractionError(
        err instanceof Error ? err.message : "Failed to delete interaction.",
      );
    }
  }

  if (loading && !customer) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading customer profile...
      </div>
    );
  }

  if (error && !customer) {
    return (
      <div className="space-y-4">
        <Link
          href="/customers"
          className="inline-block text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:text-slate-100"
        >
          ← Back to Customers
        </Link>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      </div>
    );
  }

  if (!customer) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/customers"
          className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:text-slate-100"
        >
          ← Back to Customers
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:bg-slate-800"
          >
            {editing ? "Close Edit" : "Edit Profile"}
          </button>
          <button
            type="button"
            onClick={() => void handleDeleteCustomer()}
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
          >
            Delete Customer
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {editing ? (
        <section className="rounded-xl border border-blue-200 bg-white dark:bg-slate-900 p-6 shadow-xs">
          <h2 className="mb-4 text-lg font-medium text-slate-900 dark:text-slate-100">
            Edit Customer Profile
          </h2>
          <CustomerForm
            key={customer.id}
            initialCustomer={customer}
            submitLabel="Save Changes"
            onSubmit={handleUpdateCustomer}
            onCancel={() => setEditing(false)}
          />
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  {customer.name}
                </h1>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${STATUS_BADGE[customer.status]}`}
                >
                  {customer.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{customer.email}</p>
            </div>

            <div className="text-right text-xs text-slate-500 dark:text-slate-400">
              <div>Created {formatDateTime(customer.created_at)}</div>
              <div>Updated {formatDateTime(customer.updated_at)}</div>
            </div>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Company
              </dt>
              <dd className="mt-1 text-slate-900 dark:text-slate-100">{customer.company ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Phone
              </dt>
              <dd className="mt-1 text-slate-900 dark:text-slate-100">{customer.phone ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Notes
              </dt>
              <dd className="mt-1 text-slate-900 dark:text-slate-100">{customer.notes ?? "—"}</dd>
            </div>
          </dl>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Deals</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {deals.length} linked {deals.length === 1 ? "deal" : "deals"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/deals"
              className="rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:bg-slate-800"
            >
              View Pipeline
            </Link>
            <button
              type="button"
              onClick={() => setShowDealForm((prev) => !prev)}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
            >
              {showDealForm ? "Close Form" : "+ New Deal"}
            </button>
          </div>
        </div>

        {showDealForm && (
          <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-4">
            <DealForm
              fixedCustomerId={customerId}
              submitLabel="Create Deal"
              onSubmit={handleCreateDeal}
              onCancel={() => setShowDealForm(false)}
            />
          </div>
        )}

        {deals.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            No deals linked to this customer yet.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {deals.map((deal) => (
              <div
                key={deal.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 dark:border-slate-700 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {deal.title}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {formatCurrency(deal.amount)}
                    </div>
                    {deal.expected_close_date && (
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Expected close: {deal.expected_close_date}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteDeal(deal.id, deal.title)}
                    className="rounded px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Stage</span>
                  <select
                    aria-label={`Stage for ${deal.title}`}
                    value={deal.stage}
                    onChange={(e) =>
                      void handleDealStageChange(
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
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Log Interaction
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Record a call, email, meeting, or note linked to this customer.
          </p>

          <form onSubmit={handleCreateInteraction} className="mt-4 space-y-4">
            {interactionError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {interactionError}
              </div>
            )}

            <div>
              <label
                htmlFor="interaction-type"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Type
              </label>
              <select
                id="interaction-type"
                value={interactionType}
                onChange={(e) =>
                  setInteractionType(e.target.value as InteractionType)
                }
                className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="note">Note</option>
                <option value="call">Call</option>
                <option value="email">Email</option>
                <option value="meeting">Meeting</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="interaction-summary"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Summary <span className="text-red-500">*</span>
              </label>
              <input
                id="interaction-summary"
                type="text"
                required
                maxLength={200}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Intro call about Q1 rollout"
                className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="interaction-occurred-at"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Date & Time (optional)
              </label>
              <input
                id="interaction-occurred-at"
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="interaction-details"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Details
              </label>
              <textarea
                id="interaction-details"
                rows={3}
                maxLength={4000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Key takeaways, commitments, or follow-up items..."
                className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingInteraction}
              className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
            >
              {savingInteraction ? "Saving..." : "Log Interaction"}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Activity Timeline
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {totalInteractions} logged{" "}
                {totalInteractions === 1 ? "interaction" : "interactions"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {TYPE_FILTERS.map((tab) => {
                const active = typeFilter === tab.value;
                return (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => setTypeFilter(tab.value)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {interactions.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No interactions logged yet. Use the form on the left to add one.
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {interactions.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${INTERACTION_BADGE[item.interaction_type]}`}
                        >
                          {item.interaction_type}
                        </span>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.summary}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.occurred_at ? formatDateTime(item.occurred_at) : "—"}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDeleteInteraction(item.id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>

                  {item.details && (
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                      {item.details}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
