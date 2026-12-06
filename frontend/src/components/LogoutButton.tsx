"use client";

import { useRouter } from "next/navigation";
import { setAuthToken } from "@/lib/api";

export function LogoutButton() {
  const router = useRouter();
  function logout() {
    setAuthToken(null);
    router.push("/login");
    router.refresh();
  }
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
