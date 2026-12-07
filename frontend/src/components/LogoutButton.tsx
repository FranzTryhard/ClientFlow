"use client";

import { useRouter } from "next/navigation";
import { setAuthToken } from "@/lib/api";
import { useAuthToken, useHydrated } from "@/lib/auth-state";
import { useConfirm } from "@/components/ConfirmDialog";

export function LogoutButton() {
  const router = useRouter();
  const confirmDialog = useConfirm();
  const hydrated = useHydrated();
  const token = useAuthToken();

  async function logout() {
    const ok = await confirmDialog.confirm({
      title: "Log out",
      message: "Are you sure you want to log out?",
      confirmLabel: "Log out",
    });
    if (!ok) return;
    setAuthToken(null);
    router.push("/login");
    router.refresh();
  }

  if (!hydrated || !token) return null;

  return (
    <button
      type="button"
      onClick={logout}
      className="text-sm font-medium text-slate-600 hover:text-slate-900"
    >
      Log out
    </button>
  );
}
