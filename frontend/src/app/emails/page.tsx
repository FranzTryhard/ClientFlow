"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MailIcon } from "@/components/ui/Icons";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  Card,
  INPUT_CLASS,
  PageHeader,
} from "@/components/ui/Primitives";
import { listCustomers, request } from "@/lib/api";
import type { Customer } from "@/types/customer";

export default function EmailsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [customerId, setCustomerId] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const paramCustomerId = sp.get("customer_id") ?? "";
    let active = true;

    listCustomers({ limit: 100 })
      .then((res) => {
        if (!active) return;
        setCustomers(res.items);
        if (paramCustomerId) {
          const matched = res.items.find(
            (c) => String(c.id) === paramCustomerId,
          );
          if (matched) {
            setCustomerId(String(matched.id));
            setTo(matched.email);
          }
        }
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
  }, []);

  function handleCustomerSelect(nextId: string) {
    setCustomerId(nextId);
    const selected = customers.find((c) => String(c.id) === nextId);
    if (selected) {
      setTo(selected.email);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    setStatus(null);
    try {
      const query = new URLSearchParams();
      query.set("to", to.trim());
      query.set("subject", subject.trim());
      query.set("body", body);
      if (customerId) query.set("customer_id", customerId);
      await request(`/api/v1/emails/send?${query.toString()}`, {
        method: "POST",
        successMessage: "Email sent and logged",
      });
      setStatus(`Email queued for ${to.trim()}.`);
      setSubject("");
      setBody("");
      window.dispatchEvent(new CustomEvent("cf:interaction-logged"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send email");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Compose Email"
        description="Send an email directly and automatically log it to the customer's interaction timeline."
        actions={
          customerId ? (
            <Link
              href={`/customers/${customerId}`}
              className={BUTTON_SECONDARY_CLASS}
            >
              View Customer Profile
            </Link>
          ) : undefined
        }
      />

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <AlertBanner message={error} />}
          {status && <AlertBanner tone="success" message={status} />}

          <div>
            <label
              htmlFor="email-customer"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Link to Customer{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <select
              id="email-customer"
              value={customerId}
              onChange={(e) => handleCustomerSelect(e.target.value)}
              disabled={loadingCustomers}
              className={INPUT_CLASS}
            >
              <option value="">
                {loadingCustomers
                  ? "Loading customers…"
                  : "Select a customer to auto-fill & log timeline…"}
              </option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.company ? ` (${c.company})` : ""} — {c.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="email-to"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              To <span className="text-rose-500">*</span>
            </label>
            <input
              id="email-to"
              type="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="recipient@company.com"
              className={INPUT_CLASS}
              required
            />
          </div>

          <div>
            <label
              htmlFor="email-subject"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Subject <span className="text-rose-500">*</span>
            </label>
            <input
              id="email-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Follow-up on enterprise proposal"
              className={INPUT_CLASS}
              required
            />
          </div>

          <div>
            <label
              htmlFor="email-body"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Message <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="email-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your message…"
              rows={7}
              className={INPUT_CLASS}
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={sending}
              className={BUTTON_PRIMARY_CLASS}
            >
              <MailIcon className="h-4 w-4" />
              <span>{sending ? "Sending…" : "Send Email"}</span>
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}