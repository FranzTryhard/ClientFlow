"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import { CustomerForm } from "@/components/CustomerForm";
import { DealForm } from "@/components/DealForm";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  Card,
  EmptyState,
  INPUT_CLASS,
  LoadingRows,
} from "@/components/ui/Primitives";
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
  inactive: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

const INTERACTION_BADGE: Record<InteractionType, string> = {
  note: "bg-slate-100 text-slate-700 ring-slate-500/20",
  call: "bg-blue-50 text-blue-700 ring-blue-600/20",
  email: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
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
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete customer.",
      );
    }
  }

  async function handleCreateDeal(payload: DealCreate) {
    const ok = await confirmDialog.confirm({
      title: "Add deal",
      message: `Create deal "${payload.title}" for ${formatCurrency(payload.amount)}?`,
      confirmLabel: "Create",
    });
    if (!ok) return;
    await createDeal(payload);
    setShowDealForm(false);
    await loadData();
  }

  async function handleDealStageChange(dealId: number, stage: DealStage) {
    try {
      await updateDeal(dealId, { stage });
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update deal stage.",
      );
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

  async function handleCreateInteraction(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    const ok = await confirmDialog.confirm({
      title: "Log interaction",
      message: `Log this ${interactionType}: "${summary.trim()}"?`,
      confirmLabel: "Log",
    });
    if (!ok) return;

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
      <Card>
        <LoadingRows rows={6} />
      </Card>
    );
  }

  if (error && !customer) {
    return (
      <div className="space-y-4">
        <Link href="/customers" className={BUTTON_SECONDARY_CLASS}>
          Back to Customers
        </Link>
        <AlertBanner message={error} />
      </div>
    );
  }

  if (!customer) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/customers"
          className="text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          ← Back to Customers
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/attachments?entity_type=customer&entity_id=${customer.id}`}
            className={BUTTON_SECONDARY_CLASS}
          >
            Attachments
          </Link>
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className={BUTTON_SECONDARY_CLASS}
          >
            {editing ? "Close Edit" : "Edit Profile"}
          </button>
          <button
            type="button"
            onClick={() => void handleDeleteCustomer()}
            className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
          >
            Delete Customer
          </button>
        </div>
      </div>

      {error && <AlertBanner message={error} />}

      {editing ? (
        <Card className="border-blue-200 p-6">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Edit Customer Profile
          </h2>
          <CustomerForm
            key={customer.id}
            initialCustomer={customer}
            submitLabel="Save Changes"
            onSubmit={handleUpdateCustomer}
            onCancel={() => setEditing(false)}
          />
        </Card>
      ) : (
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                  {customer.name}
                </h1>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${STATUS_BADGE[customer.status]}`}
                >
                  {customer.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">{customer.email}</p>
            </div>

            <div className="text-xs text-slate-500 tabular-nums sm:text-right">
              <div>Created {formatDateTime(customer.created_at)}</div>
              <div>Updated {formatDateTime(customer.updated_at)}</div>
            </div>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Company
              </dt>
              <dd className="mt-1 text-slate-900">{customer.company ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Phone
              </dt>
              <dd className="mt-1 text-slate-900 tabular-nums">
                {customer.phone ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Notes
              </dt>
              <dd className="mt-1 text-slate-900">{customer.notes ?? "—"}</dd>
            </div>
          </dl>
        </Card>
      )}

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Deals</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {deals.length} linked {deals.length === 1 ? "deal" : "deals"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/deals" className={BUTTON_SECONDARY_CLASS}>
              View Pipeline
            </Link>
            <button
              type="button"
              onClick={() => setShowDealForm((prev) => !prev)}
              className={BUTTON_PRIMARY_CLASS}
            >
              {showDealForm ? "Close Form" : "+ New Deal"}
            </button>
          </div>
        </div>

        {showDealForm && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <DealForm
              fixedCustomerId={customerId}
              submitLabel="Create Deal"
              onSubmit={handleCreateDeal}
              onCancel={() => setShowDealForm(false)}
            />
          </div>
        )}

        {deals.length === 0 ? (
          <EmptyState title="No deals linked to this customer yet" />
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {deals.map((deal) => (
              <div
                key={deal.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">
                      {deal.title}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-700 tabular-nums">
                      {formatCurrency(deal.amount)}
                    </div>
                    {deal.expected_close_date && (
                      <div className="mt-1 text-xs text-slate-500 tabular-nums">
                        Expected close: {deal.expected_close_date}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteDeal(deal.id, deal.title)}
                    className="rounded px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <span className="text-xs text-slate-500">Stage</span>
                  <select
                    aria-label={`Stage for ${deal.title}`}
                    value={deal.stage}
                    onChange={(e) =>
                      void handleDealStageChange(
                        deal.id,
                        e.target.value as DealStage,
                      )
                    }
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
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
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">
            Log Interaction
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Record a call, email, meeting, or note linked to this customer.
          </p>

          <form onSubmit={handleCreateInteraction} className="mt-4 space-y-4">
            {interactionError && <AlertBanner message={interactionError} />}

            <div>
              <label
                htmlFor="interaction-type"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Type
              </label>
              <select
                id="interaction-type"
                value={interactionType}
                onChange={(e) =>
                  setInteractionType(e.target.value as InteractionType)
                }
                className={INPUT_CLASS}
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
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Summary <span className="text-rose-500">*</span>
              </label>
              <input
                id="interaction-summary"
                type="text"
                required
                maxLength={200}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Intro call about Q1 rollout"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="interaction-occurred-at"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Date & Time (optional)
              </label>
              <input
                id="interaction-occurred-at"
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="interaction-details"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Details
              </label>
              <textarea
                id="interaction-details"
                rows={3}
                maxLength={4000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Key takeaways, commitments, or follow-up items…"
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              disabled={savingInteraction}
              className={`${BUTTON_PRIMARY_CLASS} w-full`}
            >
              {savingInteraction ? "Saving…" : "Log Interaction"}
            </button>
          </form>
        </Card>

        <Card className="p-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Activity Timeline
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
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
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {interactions.length === 0 ? (
            <EmptyState
              title="No interactions logged yet"
              description="Use the form on the left to record a note, call, email, or meeting."
            />
          ) : (
            <ul className="mt-4 space-y-3">
              {interactions.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${INTERACTION_BADGE[item.interaction_type]}`}
                        >
                          {item.interaction_type}
                        </span>
                        <span className="text-sm font-medium text-slate-900">
                          {item.summary}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {item.occurred_at
                          ? formatDateTime(item.occurred_at)
                          : "—"}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDeleteInteraction(item.id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </div>

                  {item.details && (
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                      {item.details}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
