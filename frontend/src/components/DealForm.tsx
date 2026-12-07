"use client";

import { useState } from "react";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  INPUT_CLASS,
} from "@/components/ui/Primitives";
import type { Customer } from "@/types/customer";
import {
  DEAL_STAGES,
  type Deal,
  type DealCreate,
  type DealStage,
} from "@/types/deal";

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
      {error && <AlertBanner message={error} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={fixedCustomerId ? "sm:col-span-2" : ""}>
          <label
            htmlFor="deal-title"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Deal Title <span className="text-rose-500">*</span>
          </label>
          <input
            id="deal-title"
            type="text"
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Annual SaaS Subscription"
            className={INPUT_CLASS}
          />
        </div>

        {!fixedCustomerId && (
          <div>
            <label
              htmlFor="deal-customer"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Customer <span className="text-rose-500">*</span>
            </label>
            <select
              id="deal-customer"
              required
              value={customerId}
              onChange={(e) => setCustomerId(Number(e.target.value))}
              className={INPUT_CLASS}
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
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Value (USD) <span className="text-rose-500">*</span>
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
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div>
          <label
            htmlFor="deal-stage"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Stage
          </label>
          <select
            id="deal-stage"
            value={stage}
            onChange={(e) => setStage(e.target.value as DealStage)}
            className={INPUT_CLASS}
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
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Expected Close Date
          </label>
          <input
            id="deal-close-date"
            type="date"
            value={expectedCloseDate}
            onChange={(e) => setExpectedCloseDate(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="deal-notes"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Notes
        </label>
        <textarea
          id="deal-notes"
          rows={2}
          maxLength={4000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Scope, key stakeholders, or blockers…"
          className={INPUT_CLASS}
        />
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className={BUTTON_SECONDARY_CLASS}
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || (!fixedCustomerId && customers.length === 0)}
          className={BUTTON_PRIMARY_CLASS}
        >
          {submitting ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
