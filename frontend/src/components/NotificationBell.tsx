"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { request } from "@/lib/api";

interface NotificationItem {
  type: string;
  title: string;
  id: number;
  due_date: string | null;
}

export function NotificationBell() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    request<{ count: number; items: NotificationItem[] }>("/api/v1/notifications")
      .then((data) => {
        if (active) setItems(data.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-sm"
        aria-label="Notifications"
      >
        🔔
        {items.length > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] text-white">
            {items.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-10 mt-2 w-72 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 shadow-lg">
          {items.length === 0 ? (
            <p className="text-sm text-slate-400">No notifications.</p>
          ) : (
            <ul className="space-y-1">
              {items.map((n) => (
                <li key={`${n.type}-${n.id}`}>
                  <Link
                    href="/tasks"
                    className="block rounded px-2 py-1 text-sm hover:bg-slate-50 dark:bg-slate-800"
                    onClick={() => setOpen(false)}
                  >
                    {n.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}