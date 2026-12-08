"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import { CustomerForm } from "@/components/CustomerForm";
import {
  ArrowUpDownIcon,
  BookmarkIcon,
  CloseIcon,
  DownloadIcon,
  PlusIcon,
  SearchIcon,
} from "@/components/ui/Icons";
import { RevealOnScroll } from "@/components/ui/Motion";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  Card,
  EmptyState,
  LoadingRows,
  PageHeader,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/Toaster";
import {
  createCustomer,
  createView,
  deleteCustomer,
  getApiBaseUrl,
  getAuthToken,
  listCustomers,
  updateCustomer,
} from "@/lib/api";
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
  const toast = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<CustomerStatus | "">("");
  const [sort, setSort] = useState<string>("created_at:desc");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [savingView, setSavingView] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      const sp = new URLSearchParams(window.location.search);
      const initialStatus = sp.get("status") as CustomerStatus | null;
      const initialSort = sp.get("sort");
      if (initialStatus && ["lead", "active", "inactive"].includes(initialStatus)) {
        setStatusFilter(initialStatus);
      }
      if (initialSort) {
        setSort(initialSort);
      }
    });
  }, []);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listCustomers({
        search,
        status: statusFilter,
        sort,
        limit: 50,
        offset,
      });
      setCustomers(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach the API.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sort, offset]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchCustomers();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchCustomers]);

  function toggleSort(field: string) {
    const [curField, curDir] = sort.split(":");
    const nextDir = curField === field && curDir === "asc" ? "desc" : "asc";
    setSort(`${field}:${nextDir}`);
    setOffset(0);
  }

  async function handleCreate(payload: CustomerCreate) {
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

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (customers.length === 0) return;
    const allSelected = customers.every((c) => selectedIds.has(c.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(customers.map((c) => c.id)));
    }
  }

  async function handleBulkStatus(status: CustomerStatus) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkBusy(true);
    setError(null);
    try {
      await Promise.all(ids.map((id) => updateCustomer(id, { status })));
      setSelectedIds(new Set());
      toast.show(`Updated ${ids.length} customer${ids.length === 1 ? "" : "s"} to ${status}`, "success");
      await fetchCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk update failed.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const confirmed = await confirmDialog.confirm({
      title: `Delete ${ids.length} customer${ids.length === 1 ? "" : "s"}`,
      message: `Move ${ids.length} selected customer${ids.length === 1 ? "" : "s"} to Trash? You can restore them later from Trash.`,
      confirmLabel: "Delete Selected",
      destructive: true,
    });
    if (!confirmed) return;

    setBulkBusy(true);
    setError(null);
    try {
      await Promise.all(ids.map((id) => deleteCustomer(id)));
      setSelectedIds(new Set());
      toast.show(`Moved ${ids.length} customer${ids.length === 1 ? "" : "s"} to Trash`, "success");
      await fetchCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk delete failed.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleDelete(customer: Customer) {
    const confirmed = await confirmDialog.confirm({
      title: "Delete customer",
      message: `Move customer "${customer.name}" (${customer.email}) to Trash? You can restore it later from Trash.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return;

    setError(null);
    try {
      await deleteCustomer(customer.id);
      setSelectedIds((prev) => {
        if (!prev.has(customer.id)) return prev;
        const next = new Set(prev);
        next.delete(customer.id);
        return next;
      });
      await fetchCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function handleSaveView() {
    setSavingView(true);
    try {
      const statusLabel = statusFilter ? `${statusFilter} ` : "All ";
      await createView({
        name: `${statusLabel}Customers (${sort.replace(":", " ")})`,
        entity_type: "customers",
        filters: statusFilter ? { status: statusFilter } : {},
        sort,
      });
      toast.show("Saved view to Saved Views", "success");
    } catch (err) {
      toast.show(
        err instanceof Error ? err.message : "Failed to save view",
        "error",
      );
    } finally {
      setSavingView(false);
    }
  }

  async function handleExportCsv() {
    try {
      const query = new URLSearchParams();
      if (search.trim()) query.set("search", search.trim());
      if (statusFilter) query.set("status", statusFilter);
      const suffix = query.toString() ? `?${query.toString()}` : "";
      const token = getAuthToken();
      const res = await fetch(`${getApiBaseUrl()}/api/v1/customers/export${suffix}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "customers.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.show("Exported customers.csv", "success");
    } catch (err) {
      toast.show(
        err instanceof Error ? err.message : "Failed to export CSV",
        "error",
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage customer contacts, account status, and company records."
        actions={
          <>
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              className={BUTTON_SECONDARY_CLASS}
            >
              <DownloadIcon className="h-4 w-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className={BUTTON_PRIMARY_CLASS}
            >
              <PlusIcon className="h-4 w-4" />
              <span>New Customer</span>
            </button>
          </>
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
                    setSelectedIds(new Set());
                  }}
                  className={`cf-press rounded-lg px-3 py-1.5 text-sm font-medium ${
                    active
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setOffset(0);
                  setSelectedIds(new Set());
                }}
                placeholder="Search name, email, or company…"
                aria-label="Search customers"
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleSaveView()}
              disabled={savingView}
              title="Save current filter & sort as a view"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
            >
              <BookmarkIcon className="h-3.5 w-3.5" />
              <span>Save View</span>
            </button>
            <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">
              {total} total
            </span>
          </div>
        </div>
      </Card>

      {error && <AlertBanner message={error} />}

      {selectedIds.size > 0 && (
        <div
          role="region"
          aria-label="Bulk customer actions"
          className="animate-cf-scale-in flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-sm"
        >
          <span className="font-medium text-blue-900 tabular-nums">
            {selectedIds.size} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkStatus("active")}
              className="cf-press rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
            >
              Set Active
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkStatus("lead")}
              className="cf-press rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50 disabled:opacity-50"
            >
              Set Lead
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkStatus("inactive")}
              className="cf-press rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Set Inactive
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkDelete()}
              className="cf-press rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white shadow-2xs hover:bg-rose-700 disabled:opacity-50"
            >
              Delete Selected
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setSelectedIds(new Set())}
              className="cf-press rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-50"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <RevealOnScroll delayMs={60}>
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
              search || statusFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("");
                    setOffset(0);
                  }}
                  className={BUTTON_SECONDARY_CLASS}
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className={BUTTON_PRIMARY_CLASS}
                >
                  New Customer
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={customers.length > 0 && customers.every((c) => selectedIds.has(c.id))}
                      onChange={toggleSelectAll}
                      aria-label="Select all visible customers"
                      className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                  </th>
                  <th className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("name")}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Customer</span>
                      <ArrowUpDownIcon className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("company")}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Company</span>
                      <ArrowUpDownIcon className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("status")}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Status</span>
                      <ArrowUpDownIcon className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {customers.map((customer) => {
                  const selected = selectedIds.has(customer.id);
                  return (
                  <tr
                    key={customer.id}
                    className={`transition-colors ${
                      selected ? "bg-blue-50/50 hover:bg-blue-50/80" : "hover:bg-slate-50/80"
                    }`}
                  >
                    <td className="w-10 px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleSelect(customer.id)}
                        aria-label={`Select ${customer.name}`}
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                    </td>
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
                        <button
                          type="button"
                          onClick={() =>
                            window.dispatchEvent(
                              new CustomEvent("cf:open-quick-interaction", {
                                detail: { customerId: customer.id },
                              }),
                            )
                          }
                          className="cf-press rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        >
                          Log
                        </button>
                        <Link
                          href={`/customers/${customer.id}`}
                          className="cf-press rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => setEditingCustomer(customer)}
                          className="cf-press rounded-md px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(customer)}
                          className="cf-press rounded-md px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-sm">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => {
                setOffset(Math.max(0, offset - 50));
                setSelectedIds(new Set());
              }}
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
              onClick={() => {
                setOffset(offset + 50);
                setSelectedIds(new Set());
              }}
              className={BUTTON_SECONDARY_CLASS}
            >
              Next
            </button>
          </div>
        )}
      </Card>
      </RevealOnScroll>

      {showCreateModal && (
        <div
          className="animate-cf-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="animate-cf-scale-in w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900">New Customer</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <CloseIcon className="h-4 w-4" />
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
