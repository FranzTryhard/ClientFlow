"use client";

import { useSyncExternalStore } from "react";

function subscribeAuth(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("cf:auth", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("cf:auth", callback);
    window.removeEventListener("storage", callback);
  };
}

function getClientTokenSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("cf_token");
}

function getServerTokenSnapshot(): string | null {
  return null;
}

function subscribeHydrated(): () => void {
  return () => {};
}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false,
  );
}

export function useAuthToken(): string | null {
  return useSyncExternalStore(
    subscribeAuth,
    getClientTokenSnapshot,
    getServerTokenSnapshot,
  );
}
