"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import {
  ChevronDownIcon,
  HelpCircleIcon,
  LogOutIcon,
  SettingsIcon,
} from "@/components/ui/Icons";
import { getMe, setAuthToken } from "@/lib/api";
import { useAuthToken, useHydrated } from "@/lib/auth-state";
import type { User } from "@/types/user";

function initials(name?: string | null): string {
  if (!name) return "U";
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function UserMenu() {
  const router = useRouter();
  const confirmDialog = useConfirm();
  const hydrated = useHydrated();
  const token = useAuthToken();
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hydrated || !token) return;
    let active = true;
    const syncUser = () => {
      getMe()
        .then((u) => {
          if (active) setUser(u);
        })
        .catch(() => {});
    };
    syncUser();
    window.addEventListener("cf:user-updated", syncUser);
    return () => {
      active = false;
      window.removeEventListener("cf:user-updated", syncUser);
    };
  }, [hydrated, token]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function handleLogout() {
    setOpen(false);
    const ok = await confirmDialog.confirm({
      title: "Log out",
      message: "Are you sure you want to log out of ClientFlow?",
      confirmLabel: "Log out",
    });
    if (!ok) return;
    setAuthToken(null);
    setUser(null);
    router.push("/login");
    router.refresh();
  }

  if (!hydrated || !token) return null;

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-sm transition-colors hover:bg-slate-50"
      >
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-xs font-semibold text-blue-700">
          {initials(user?.name)}
        </span>
        <span className="hidden max-w-28 truncate font-medium text-slate-700 md:inline">
          {user?.name ?? "Account"}
        </span>
        <ChevronDownIcon className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold text-slate-900">
                {user?.name ?? "Signed in"}
              </p>
              {user?.role && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                  {user.role}
                </span>
              )}
            </div>
            {user?.email && (
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {user.email}
              </p>
            )}
          </div>

          <div className="p-1.5">
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              <SettingsIcon className="h-4 w-4 text-slate-400" />
              <span>Account settings</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                window.dispatchEvent(new Event("cf:open-help"));
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
            >
              <HelpCircleIcon className="h-4 w-4 text-slate-400" />
              <span>Keyboard shortcuts</span>
            </button>
            <Link
              href="/forgot-password"
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Reset password
            </Link>
          </div>

          <div className="border-t border-slate-100 p-1.5">
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
            >
              <LogOutIcon className="h-4 w-4" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
