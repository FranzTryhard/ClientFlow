"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import {
  deleteAttachment,
  listAttachments,
  uploadAttachment,
} from "@/lib/api";
import type { Attachment } from "@/types/attachment";

function AttachmentsContent() {
  const params = useSearchParams();
  const entityType = params.get("entity_type") ?? "customer";
  const entityId = Number(params.get("entity_id") ?? "0");
  const [items, setItems] = useState<Attachment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function refresh() {
    if (!entityId) return;
    try {
      setItems(await listAttachments(entityType, entityId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }

  useEffect(() => {
    queueMicrotask(() => {
      refresh();
    });
  }, [entityType, entityId]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !entityId) return;
    try {
      await uploadAttachment(entityType, entityId, file);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleDelete(id: number) {
    try {
      await deleteAttachment(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Attachments</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {entityType} #{entityId}
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <input ref={fileRef} type="file" onChange={handleUpload} className="text-sm" />
      <ul className="space-y-2">
        {items.map((a) => (
          <li key={a.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
            <a
              href={`/api/v1/attachments/${a.id}/download`}
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              {a.filename}
            </a>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>{(a.size_bytes / 1024).toFixed(1)} KB</span>
              <button onClick={() => handleDelete(a.id)} className="text-red-600 hover:underline">
                Delete
              </button>
            </div>
          </li>
        ))}
        {items.length === 0 && <p className="text-sm text-slate-400">No attachments.</p>}
      </ul>
    </div>
  );
}

export default function AttachmentsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500 dark:text-slate-400">Loading...</p>}>
      <AttachmentsContent />
    </Suspense>
  );
}