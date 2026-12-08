"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import {
  DownloadIcon,
  FileTextIcon,
  PaperclipIcon,
  UploadIcon,
} from "@/components/ui/Icons";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  Card,
  EmptyState,
  INPUT_CLASS,
  LoadingRows,
  PageHeader,
} from "@/components/ui/Primitives";
import {
  deleteAttachment,
  downloadAttachment,
  listAttachments,
  listCustomers,
  listDeals,
  uploadAttachment,
} from "@/lib/api";
import type { Attachment } from "@/types/attachment";
import type { Customer } from "@/types/customer";
import type { Deal } from "@/types/deal";

function AttachmentsContent() {
  const params = useSearchParams();
  const confirmDialog = useConfirm();
  const initialType = params.get("entity_type") ?? "";
  const initialId = Number(params.get("entity_id") ?? "0");

  const [filterType, setFilterType] = useState(initialType);
  const [filterId, setFilterId] = useState(initialId);
  const [uploadType, setUploadType] = useState<"customer" | "deal">(
    initialType === "deal" ? "deal" : "customer",
  );
  const [uploadId, setUploadId] = useState<number>(initialId || 0);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [items, setItems] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listAttachments(
        filterType || undefined,
        filterId > 0 ? filterId : undefined,
      );
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load attachments");
    } finally {
      setLoading(false);
    }
  }, [filterType, filterId]);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  useEffect(() => {
    let active = true;
    Promise.all([listCustomers({ limit: 100 }), listDeals({ limit: 100 })])
      .then(([cRes, dRes]) => {
        if (!active) return;
        setCustomers(cRes.items);
        setDeals(dRes.items);
        setUploadId((prev) => {
          if (prev > 0) return prev;
          return cRes.items[0]?.id ?? dRes.items[0]?.id ?? 0;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !uploadId) return;
    setUploading(true);
    setError(null);
    try {
      await uploadAttachment(uploadType, uploadId, file);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleDelete(a: Attachment) {
    const ok = await confirmDialog.confirm({
      title: "Delete Attachment",
      message: `Permanently delete "${a.filename}"?`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteAttachment(a.id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  async function handleDownload(a: Attachment) {
    setError(null);
    try {
      await downloadAttachment(a.id, a.filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    }
  }

  function recordLabel(entityType: string, entityId: number): string {
    if (entityType === "customer") {
      const c = customers.find((x) => x.id === entityId);
      return c ? c.name : `Customer #${entityId}`;
    }
    if (entityType === "deal") {
      const d = deals.find((x) => x.id === entityId);
      return d ? d.title : `Deal #${entityId}`;
    }
    return `${entityType} #${entityId}`;
  }

  function recordHref(entityType: string, entityId: number): string {
    if (entityType === "customer") return `/customers/${entityId}`;
    if (entityType === "deal") return "/deals";
    return "/customers";
  }

  const uploadTargets = uploadType === "customer" ? customers : deals;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attachments"
        description="Central library of files, contracts, and proposals linked to your customers and deals."
      />

      {error && <AlertBanner message={error} />}

      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Attach to Record Type
              </label>
              <select
                value={uploadType}
                onChange={(e) => {
                  const next = e.target.value as "customer" | "deal";
                  setUploadType(next);
                  const first = next === "customer" ? customers[0]?.id : deals[0]?.id;
                  setUploadId(first ?? 0);
                }}
                className={INPUT_CLASS}
              >
                <option value="customer">Customer</option>
                <option value="deal">Deal</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Target {uploadType === "customer" ? "Customer" : "Deal"}
              </label>
              <select
                value={uploadId}
                onChange={(e) => setUploadId(Number(e.target.value))}
                disabled={uploadTargets.length === 0}
                className={INPUT_CLASS}
              >
                {uploadTargets.length === 0 ? (
                  <option value={0}>No records available</option>
                ) : (
                  uploadTargets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {"name" in item ? item.name : item.title}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              onChange={handleUpload}
              className="sr-only"
              id="attachment-upload-input"
            />
            <button
              type="button"
              disabled={uploading || !uploadId}
              onClick={() => fileRef.current?.click()}
              className={BUTTON_PRIMARY_CLASS}
            >
              <UploadIcon className="h-4 w-4" />
              <span>{uploading ? "Uploading…" : "Upload File"}</span>
            </button>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <div className="flex items-center gap-2">
            <PaperclipIcon className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-900">
              Files ({items.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter attachments by type"
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value);
                setFilterId(0);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
            >
              <option value="">All records</option>
              <option value="customer">Customers only</option>
              <option value="deal">Deals only</option>
            </select>
            {(filterType || filterId > 0) && (
              <button
                type="button"
                onClick={() => {
                  setFilterType("");
                  setFilterId(0);
                }}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                Show all
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <LoadingRows rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No attachments yet"
            description="Choose a customer or deal above and upload a contract, proposal, or document."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((a) => (
              <li
                key={a.id}
                className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <FileTextIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => void handleDownload(a)}
                      className="block truncate text-left text-sm font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                    >
                      {a.filename}
                    </button>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <Link
                        href={recordHref(a.entity_type, a.entity_id)}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {recordLabel(a.entity_type, a.entity_id)}
                      </Link>
                      <span>·</span>
                      <span className="capitalize">{a.entity_type}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {(a.size_bytes / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => void handleDownload(a)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(a)}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function AttachmentsPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <LoadingRows rows={4} />
        </Card>
      }
    >
      <AttachmentsContent />
    </Suspense>
  );
}