"use client";

import { useState } from "react";
import type { Customer } from "@/types/customer";
import { DEAL_STAGES, type Deal, type DealCreate, type DealStage } from "@/types/deal";

interface DealFormProps {
  customers?: Customer[];
  fixedCustomerId?: number;
  initialDeal?: Deal | null;
  submitLabel: string;
  onSubmit: (payload: DealCreate) => Promise<void>;
  onCancel?: () => void;
}

export function DealForm({
  customers = [],
  fixedCustomerId,
  initialDeal,
  submitLabel,
  onSubmit,
  onCancel,
}: DealFormProps) {
  const defaultCustomerId =
    fixedCustomerId ??
    initialDeal?.customer_id ??
    (customers.length > 0 ? customers[0].id : 0);

  const [customerId, setCustomerId] = useState<number>(defaultCustomerId);
  const [title, setTitle] = useState(initialDeal?.title ?? "");
  const [amount, setAmount] = useState(initialDeal?.amount ?? "0.00");
  const [stage, setStage] = useState<DealStage>(
    initialDeal?.stage ?? "qualified",
  );
  const [expectedCloseDate, setExpectedCloseDate] = useState(
    initialDeal?.expected_close_date ?? "",
  );
  const [notes, setNotes] = useState(initialDeal?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!customerId) {
      setError("Please select a customer for this deal.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        customer_id: customerId,
        title: title.trim(),
        amount: amount.trim() || "0.00",
        stage,
        expected_close_date: expectedCloseDate || null,
        notes: notes.trim() || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save deal.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={fixedCustomerId ? "sm:col-span-2" : ""}>
          <label
            htmlFor="deal-title"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Deal Title <span className="text-red-500">*</span>
          </label>
          <input
            id="deal-title"
            type="text"
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Annual SaaS Subscription"
            className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 shadow-xs focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        {!fixedCustomerId && (
          <div>
            <label
              htmlFor="deal-customer"
              className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Customer <span className="text-red-500">*</span>
            </label>
            <select
              id="deal-customer"
              required
              value={customerId}
              onChange={(e) => setCustomerId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 shadow-xs focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {customers.length === 0 ? (
                <option value={0}>No customers available</option>
              ) : (
                customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                    {customer.company ? ` (${customer.company})` : ""}
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        <div>
          <label
            htmlFor="deal-amount"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Value (USD) <span className="text-red-500">*</span>
          </label>
          <input
            id="deal-amount"
            type="number"
            min="0"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="5000.00"
            className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 shadow-xs focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="deal-stage"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Stage
          </label>
          <select
            id="deal-stage"
            value={stage}
            onChange={(e) => setStage(e.target.value as DealStage)}
            className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 shadow-xs focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            {DEAL_STAGES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="deal-close-date"
            className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Expected Close Date
          </label>
          <input
            id="deal-close-date"
            type="date"
            value={expectedCloseDate}
            onChange={(e) => setExpectedCloseDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 shadow-xs focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="deal-notes"
          className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          Notes
        </label>
        <textarea
          id="deal-notes"
          rows={2}
          maxLength={4000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Scope, key stakeholders, or blockers..."
          className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 shadow-xs focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:bg-slate-800 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || (!fixedCustomerId && customers.length === 0)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
        >
          {submitting ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
