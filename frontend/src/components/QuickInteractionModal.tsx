"use client";

import { useEffect, useState } from "react";
import {
  CloseIcon,
  FileTextIcon,
  MailIcon,
  PhoneIcon,
  VideoIcon,
} from "@/components/ui/Icons";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  INPUT_CLASS,
} from "@/components/ui/Primitives";
import { createInteraction, listCustomers } from "@/lib/api";
import type { Customer } from "@/types/customer";
import type { InteractionType } from "@/types/interaction";

const INTERACTION_TYPES: Array<{
  value: InteractionType;
  label: string;
  icon: typeof FileTextIcon;
}> = [
  { value: "note", label: "Note", icon: FileTextIcon },
  { value: "call", label: "Call", icon: PhoneIcon },
  { value: "email", label: "Email", icon: MailIcon },
  { value: "meeting", label: "Meeting", icon: VideoIcon },
];

export function QuickInteractionModal() {
  const [open, setOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customerId, setCustomerId] = useState<number>(0);
  const [type, setType] = useState<InteractionType>("call");
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onOpen(e: Event) {
      const detail = (e as CustomEvent<{ customerId?: number; type?: InteractionType }>).detail;
      setOpen(true);
      setError(null);
      if (detail?.type) setType(detail.type);
      if (detail?.customerId) setCustomerId(detail.customerId);
    }
    window.addEventListener("cf:open-quick-interaction", onOpen);
    return () => window.removeEventListener("cf:open-quick-interaction", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setLoadingCustomers(true);
    });
    listCustomers({ limit: 100 })
      .then((res) => {
        if (!active) return;
        setCustomers(res.items);
        setCustomerId((prev) =>
          prev && res.items.some((c) => c.id === prev)
            ? prev
            : (res.items[0]?.id ?? 0),
        );
      })
      .catch(() => {
        if (active) setCustomers([]);
      })
      .finally(() => {
        if (active) setLoadingCustomers(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId || !summary.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await createInteraction(customerId, {
        interaction_type: type,
        summary: summary.trim(),
        details: details.trim() || null,
        occurred_at: new Date().toISOString(),
      });
      setSummary("");
      setDetails("");
      setOpen(false);
      window.dispatchEvent(
        new CustomEvent("cf:interaction-logged", { detail: { customerId } }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log interaction");
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="animate-cf-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-interaction-title"
      onClick={() => setOpen(false)}
    >
      <div
        className="animate-cf-scale-in w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2
              id="quick-interaction-title"
              className="text-base font-semibold text-slate-900"
            >
              Log Customer Interaction
            </h2>
            <p className="text-xs text-slate-500">
              Capture a call, email, meeting, or note from anywhere.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <AlertBanner message={error} />}

          <div>
            <label
              htmlFor="quick-interaction-customer"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Customer <span className="text-rose-500">*</span>
            </label>
            <select
              id="quick-interaction-customer"
              value={customerId}
              onChange={(e) => setCustomerId(Number(e.target.value))}
              disabled={loadingCustomers || customers.length === 0}
              className={INPUT_CLASS}
              required
            >
              {loadingCustomers ? (
                <option value={0}>Loading customers…</option>
              ) : customers.length === 0 ? (
                <option value={0}>No customers found</option>
              ) : (
                customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.company ? ` (${c.company})` : ""}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              Type
            </span>
            <div className="grid grid-cols-4 gap-2">
              {INTERACTION_TYPES.map((item) => {
                const Icon = item.icon;
                const active = type === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setType(item.value)}
                    className={`cf-press flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium ${
                      active
                        ? "border-blue-600 bg-blue-50 text-blue-700 shadow-2xs"
                        : "border-slate-200 bg-white text-slate-600 hover:-translate-y-0.5 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-interaction-summary"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Summary <span className="text-rose-500">*</span>
            </label>
            <input
              id="quick-interaction-summary"
              type="text"
              autoFocus
              required
              maxLength={200}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Pricing follow-up call with stakeholders"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="quick-interaction-details"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Notes / Details
            </label>
            <textarea
              id="quick-interaction-details"
              rows={3}
              maxLength={4000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Key takeaways or next steps…"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={BUTTON_SECONDARY_CLASS}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !customerId}
              className={BUTTON_PRIMARY_CLASS}
            >
              {saving ? "Logging…" : "Log Interaction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
