"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { loadAuthToken } from "@/lib/api";

export function GlobalSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");
  useEffect(() => {
    loadAuthToken();
  }, []);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="hidden sm:block">
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search…"
        className="w-48 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm outline-none focus:border-blue-400 focus:bg-white dark:bg-slate-900"
      />
    </form>
  );
}