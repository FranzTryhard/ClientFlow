"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  CloseIcon,
  DownloadIcon,
  FileTextIcon,
  UploadIcon,
} from "@/components/ui/Icons";
import {
  AlertBanner,
  BUTTON_PRIMARY_CLASS,
  BUTTON_SECONDARY_CLASS,
  Card,
  PageHeader,
} from "@/components/ui/Primitives";
import { getApiBaseUrl, getAuthToken, loadAuthToken } from "@/lib/api";

const SAMPLE_CSV = [
  "name,email,company,phone,status,notes",
  'Maya Patel,maya@example.com,Horizon Tech,+1 415 555 0142,lead,"Met at SaaS summit"',
  'Liam Chen,liam@veritas.io,Veritas Labs,+1 212 555 0198,active,"Annual contract customer"',
].join("\n");

export default function ImportPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [result, setResult] = useState<{
    created: number;
    errors: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function downloadTemplate() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "clientflow-customers-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setFile(dropped);
      setResult(null);
      setError(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      loadAuthToken();
      const form = new FormData();
      form.append("file", file);
      const token = getAuthToken();
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/v1/import/customers`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      if (!res.ok) throw new Error("Import failed");
      setResult(
        (await res.json()) as { created: number; errors: string[] },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Import Customers"
        description="Bulk upload contacts from a CSV file with automatic duplicate and validation checks."
        actions={
          <button
            type="button"
            onClick={downloadTemplate}
            className={BUTTON_SECONDARY_CLASS}
          >
            <DownloadIcon className="h-4 w-4" />
            <span>Sample CSV</span>
          </button>
        }
      />

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span className="font-medium text-slate-700">Expected columns:</span>
              {["name*", "email*", "company", "phone", "status", "notes"].map(
                (col) => (
                  <code
                    key={col}
                    className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                  >
                    {col}
                  </code>
                ),
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                dragOver
                  ? "border-blue-500 bg-blue-50/50"
                  : "border-slate-200 bg-slate-50/60 hover:border-blue-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-blue-600 shadow-xs ring-1 ring-slate-200">
                <UploadIcon className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-900">
                Click to choose a CSV file or drag and drop
              </p>
              <p className="mt-1 text-xs text-slate-500">
                UTF-8 CSV files up to 10 MB
              </p>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setResult(null);
                  setError(null);
                }}
                className="sr-only"
              />
            </div>
          </div>

          {file && (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileTextIcon className="h-4 w-4 shrink-0 text-blue-600" />
                <span className="truncate text-sm font-medium text-slate-800">
                  {file.name}
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  ({(file.size / 1024).toFixed(1)} KB)
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                aria-label="Remove selected file"
                className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          )}

          {error && <AlertBanner message={error} />}

          {result && (
            <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-emerald-900">
                  Imported {result.created}{" "}
                  {result.created === 1 ? "customer" : "customers"}
                </p>
                <Link
                  href="/customers"
                  className="text-xs font-medium text-emerald-800 underline hover:text-emerald-950"
                >
                  View Customers →
                </Link>
              </div>
              {result.errors.length > 0 && (
                <div className="rounded-md border border-amber-200 bg-white p-3">
                  <p className="text-xs font-semibold text-amber-800">
                    Skipped {result.errors.length} row(s):
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-amber-700">
                    {result.errors.slice(0, 8).map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={loading || !file}
              className={BUTTON_PRIMARY_CLASS}
            >
              <UploadIcon className="h-4 w-4" />
              <span>{loading ? "Importing…" : "Import Customers"}</span>
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}