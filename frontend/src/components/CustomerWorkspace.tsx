"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CustomerForm } from "@/components/CustomerForm";
import {
  createCustomer,
  deleteCustomer,
  listCustomers,
  updateCustomer,
} from "@/lib/api";
import type { Customer, CustomerCreate, CustomerStatus } from "@/types/customer";

const STATUS_BADGE: Record<CustomerStatus, string> = {
  lead: "bg-amber-50 text-amber-700 ring-amber-600/20",
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  inactive: "bg-slate-100 text-slate-600 dark:text-slate-400 ring-slate-500/20",
};

const FILTER_TABS: Array<{ value: CustomerStatus | ""; label: string }> = [
  { value: "", label: "All" },
  { value: "lead", label: "Lead" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export function CustomerWorkspace() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<CustomerStatus | "">("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listCustomers({
        search,
        status: statusFilter,
        limit: 50,
        offset: offset,
      });
      setCustomers(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach the FastAPI backend.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, offset]);

  useEffect(() => {
    setOffset(0);
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchCustomers();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchCustomers]);

  async function handleCreate(payload: CustomerCreate) {
    await createCustomer(payload);
    setShowCreateForm(false);
    await fetchCustomers();
  }

  async function handleUpdate(payload: CustomerCreate) {
    if (!editingCustomer) return;
    await updateCustomer(editingCustomer.id, payload);
    setEditingCustomer(null);
    await fetchCustomers();
  }

  async function handleDelete(customer: Customer) {
    const confirmed = window.confirm(
      `Delete customer "${customer.name}" (${customer.email})?`,
    );
    if (!confirmed) return;

    setError(null);
    try {
      await deleteCustomer(customer.id);
      await fetchCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Customers
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage customer contacts stored in PostgreSQL via FastAPI.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/customers/new"
            className="rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:bg-slate-800"
          >
            Dedicated Form
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditingCustomer(null);
              setShowCreateForm((prev) => !prev);
            }}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-blue-700"
          >
            {showCreateForm ? "Close Form" : "+ New Customer"}
          </button>
        </div>
      </div>

      {showCreateForm && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs">
          <h2 className="mb-4 text-lg font-medium text-slate-900 dark:text-slate-100">
            Create Customer
          </h2>
          <CustomerForm
            submitLabel="Create Customer"
            onSubmit={handleCreate}
            onCancel={() => setShowCreateForm(false)}
          />
        </section>
      )}

      {editingCustomer && (
        <section className="rounded-xl border border-blue-200 bg-white dark:bg-slate-900 p-6 shadow-xs">
          <h2 className="mb-4 text-lg font-medium text-slate-900 dark:text-slate-100">
            Edit Customer: {editingCustomer.name}
          </h2>
          <CustomerForm
            key={editingCustomer.id}
            initialCustomer={editingCustomer}
            submitLabel="Save Changes"
            onSubmit={handleUpdate}
            onCancel={() => setEditingCustomer(null)}
          />
        </section>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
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

        <div className="flex items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or company..."
            aria-label="Search customers"
            className="w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 sm:w-64"
          />
          <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
            {total} total
          </span>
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
      <div className="flex items-center justify-between text-sm">
        <button
          type="button"
          disabled={offset === 0}
          onClick={() => setOffset(Math.max(0, offset - 50))}
          className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40"
        >
          Previous
        </button>
        <span className="text-slate-500 dark:text-slate-400">
          {total === 0 ? 0 : offset + 1}–{Math.min(offset + 50, total)} of {total}
        </span>
        <button
          type="button"
          disabled={offset + 50 >= total}
          onClick={() => setOffset(offset + 50)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40"
        >
          Next
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading customers...
          </div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No customers found
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {search || statusFilter
                ? "Try clearing your search or status filter."
                : "Create your first customer to verify the Next.js → FastAPI → PostgreSQL pipeline."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white dark:bg-slate-900">
                {customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-slate-50 dark:bg-slate-800/70">
                    <td className="px-4 py-3">
                      <Link
                        href={`/customers/${customer.id}`}
                        className="font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 hover:underline"
                      >
                        {customer.name}
                      </Link>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {customer.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {customer.company ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {customer.phone ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${STATUS_BADGE[customer.status]}`}
                      >
                        {customer.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/customers/${customer.id}`}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCreateForm(false);
                            setEditingCustomer(customer);
                          }}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(customer)}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
