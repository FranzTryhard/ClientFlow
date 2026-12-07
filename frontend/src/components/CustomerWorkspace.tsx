"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import { CustomerForm } from "@/components/CustomerForm";
import { PlusIcon, SearchIcon } from "@/components/ui/Icons";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  Card,
  EmptyState,
  LoadingRows,
  PageHeader,
} from "@/components/ui/Primitives";
import { createCustomer, deleteCustomer, listCustomers, updateCustomer } from "@/lib/api";
import type { Customer, CustomerCreate, CustomerStatus } from "@/types/customer";

const STATUS_BADGE: Record<CustomerStatus, string> = {
  lead: "bg-amber-50 text-amber-700 ring-amber-600/20",
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  inactive: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

const FILTER_TABS: Array<{ value: CustomerStatus | ""; label: string }> = [
  { value: "", label: "All" },
  { value: "lead", label: "Lead" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export function CustomerWorkspace() {
  const confirmDialog = useConfirm();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<CustomerStatus | "">("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listCustomers({
        search,
        status: statusFilter,
        limit: 50,
        offset,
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
    const timer = setTimeout(() => {
      void fetchCustomers();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchCustomers]);

  async function handleCreate(payload: CustomerCreate) {
    const ok = await confirmDialog.confirm({
      title: "Add customer",
      message: `Add "${payload.name}" as a new customer?`,
      confirmLabel: "Add",
    });
    if (!ok) return;
    await createCustomer(payload);
    setShowCreateModal(false);
    await fetchCustomers();
  }

  async function handleUpdate(payload: CustomerCreate) {
    if (!editingCustomer) return;
    await updateCustomer(editingCustomer.id, payload);
    setEditingCustomer(null);
    await fetchCustomers();
  }

  async function handleDelete(customer: Customer) {
    const confirmed = await confirmDialog.confirm({
      title: "Delete customer",
      message: `Delete customer "${customer.name}" (${customer.email})? This cannot be undone.`,
      confirmLabel: "Delete",
      destructive: true,
    });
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
      <PageHeader
        title="Customers"
        description="Manage customer contacts, account status, and company records."
        actions={
          <button type="button" onClick={() => setShowCreateModal(true)} className={BUTTON_PRIMARY_CLASS}>
            <PlusIcon className="h-4 w-4" />
            <span>New Customer</span>
          </button>
        }
      />

      {editingCustomer && (
        <Card className="border-blue-200 p-6">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Edit Customer: {editingCustomer.name}
          </h2>
          <CustomerForm
            key={editingCustomer.id}
            initialCustomer={editingCustomer}
            submitLabel="Save Changes"
            onSubmit={handleUpdate}
            onCancel={() => setEditingCustomer(null)}
          />
        </Card>
      )}

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter by status">
            {FILTER_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setStatusFilter(tab.value);
                    setOffset(0);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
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

          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-72">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setOffset(0);
                }}
                placeholder="Search name, email, or company…"
                aria-label="Search customers"
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
            <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">
              {total} total
            </span>
          </div>
        </div>
      </Card>

      {error && <AlertBanner message={error} />}

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingRows rows={6} />
        ) : customers.length === 0 ? (
          <EmptyState
            title="No customers found"
            description={
              search || statusFilter
                ? "Try clearing your search query or status filter."
                : "Create your first customer to start tracking interactions and deals."
            }
            action={
              !search && !statusFilter ? (
                <Link href="/customers/new" className={BUTTON_PRIMARY_CLASS}>
                  New Customer
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Company</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/customers/${customer.id}`}
                        className="font-medium text-slate-900 hover:text-blue-600 hover:underline"
                      >
                        {customer.name}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {customer.email}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      {customer.company ?? "—"}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 tabular-nums">
                      {customer.phone ?? "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${STATUS_BADGE[customer.status]}`}
                      >
                        {customer.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/customers/${customer.id}`}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => setEditingCustomer(customer)}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(customer)}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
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

        {total > 0 && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-sm">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - 50))}
              className={BUTTON_SECONDARY_CLASS}
            >
              Previous
            </button>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              Showing {offset + 1}–{Math.min(offset + 50, total)} of {total}
            </span>
            <button
              type="button"
              disabled={offset + 50 >= total}
              onClick={() => setOffset(offset + 50)}
              className={BUTTON_SECONDARY_CLASS}
            >
              Next
            </button>
          </div>
        )}
      </Card>

      {showCreateModal && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">New Customer</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-sm text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>
            <CustomerForm
              submitLabel="Create Customer"
              onSubmit={handleCreate}
              onCancel={() => setShowCreateModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
