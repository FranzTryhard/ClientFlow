"use client";

import { useState } from "react";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  INPUT_CLASS,
} from "@/components/ui/Primitives";
import type { Customer, CustomerCreate, CustomerStatus } from "@/types/customer";

interface CustomerFormProps {
  initialCustomer?: Customer | null;
  submitLabel: string;
  onSubmit: (payload: CustomerCreate) => Promise<void>;
  onCancel?: () => void;
}

const STATUS_OPTIONS: Array<{ value: CustomerStatus; label: string }> = [
  { value: "lead", label: "Lead" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export function CustomerForm({
  initialCustomer,
  submitLabel,
  onSubmit,
  onCancel,
}: CustomerFormProps) {
  const [name, setName] = useState(initialCustomer?.name ?? "");
  const [email, setEmail] = useState(initialCustomer?.email ?? "");
  const [company, setCompany] = useState(initialCustomer?.company ?? "");
  const [phone, setPhone] = useState(initialCustomer?.phone ?? "");
  const [status, setStatus] = useState<CustomerStatus>(
    initialCustomer?.status ?? "lead",
  );
  const [notes, setNotes] = useState(initialCustomer?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await onSubmit({
        name: name.trim(),
        email: email.trim(),
        company: company.trim() || null,
        phone: phone.trim() || null,
        status,
        notes: notes.trim() || null,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save customer.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <AlertBanner message={error} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="customer-name"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Full Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="customer-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ada Lovelace"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="customer-email"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Email Address <span className="text-rose-500">*</span>
          </label>
          <input
            id="customer-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ada@example.com"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="customer-company"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Company
          </label>
          <input
            id="customer-company"
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Analytical Engines"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="customer-phone"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Phone
          </label>
          <input
            id="customer-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 (555) 010-2000"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="customer-status"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Status
        </label>
        <select
          id="customer-status"
          value={status}
          onChange={(e) => setStatus(e.target.value as CustomerStatus)}
          className={`${INPUT_CLASS} sm:w-48`}
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="customer-notes"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Notes
        </label>
        <textarea
          id="customer-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Context, onboarding notes, or next follow-up…"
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
          disabled={submitting}
          className={BUTTON_PRIMARY_CLASS}
        >
          {submitting ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
