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
  const [emailDeliveryConfigured, setEmailDeliveryConfigured] = useState<boolean | null>(null);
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

    Promise.all([
      listCustomers({ limit: 100 }),
      request<{ configured: boolean }>("/api/v1/emails/status").catch(() => ({
        configured: false,
      })),
    ])
      .then(([res, emailStatus]) => {
        if (!active) return;
        setCustomers(res.items);
        setEmailDeliveryConfigured(Boolean(emailStatus.configured));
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
        if (active) {
          setCustomers([]);
          setEmailDeliveryConfigured(false);
        }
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
      const result = await request<{
        status: string;
        delivered: boolean;
        to: string;
        message?: string;
      }>("/api/v1/emails/send", {
        method: "POST",
        body: JSON.stringify({
          to: to.trim(),
          subject: subject.trim(),
          body,
          customer_id: customerId ? Number(customerId) : null,
        }),
        successMessage: emailDeliveryConfigured
          ? "Email sent and logged"
          : "Email interaction logged",
      });
      setStatus(
        result.message ??
          (result.delivered
            ? `Email sent to ${to.trim()}.`
            : `Email logged for ${to.trim()}.`),
      );
      setSubject("");
      setBody("");
      window.dispatchEvent(new CustomEvent("cf:interaction-logged"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process email");
    } finally {
      setSending(false);
    }
  }

  const mailtoHref =
    to.trim() && !/[\r\n]/.test(to)
      ? `mailto:${encodeURIComponent(to.trim())}?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(body)}`
      : undefined;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Compose Email"
        description={
          emailDeliveryConfigured
            ? "Send an email directly and automatically log it to the customer's interaction timeline."
            : "Log outgoing email interactions to a customer's timeline or launch your default mail app."
        }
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

      {emailDeliveryConfigured === false && (
        <AlertBanner
          tone="info"
          message="External email delivery is not configured yet (set RESEND_API_KEY in server env to enable). Submitting logs the message to the linked customer's timeline, or use Open in Mail App to send from your own client."
        />
      )}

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

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            {mailtoHref && (
              <a
                href={mailtoHref}
                className={BUTTON_SECONDARY_CLASS}
              >
                Open in Mail App
              </a>
            )}
            <button
              type="submit"
              disabled={sending}
              className={BUTTON_PRIMARY_CLASS}
            >
              <MailIcon className="h-4 w-4" />
              <span>
                {sending
                  ? emailDeliveryConfigured
                    ? "Sending…"
                    : "Logging…"
                  : emailDeliveryConfigured
                    ? "Send Email"
                    : "Log Email Interaction"}
              </span>
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}