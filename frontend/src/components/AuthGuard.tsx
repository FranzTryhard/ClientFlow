"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthToken, useHydrated } from "@/lib/auth-state";

const PUBLIC_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((x) => pathname === x || pathname.startsWith(`${x}/`));
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const hydrated = useHydrated();
  const token = useAuthToken();
  const publicRoute = isPublicPath(pathname);

  useEffect(() => {
    if (hydrated && !publicRoute && !token) {
      router.replace("/login");
    }
  }, [hydrated, publicRoute, token, router]);

  if (publicRoute) {
    return <>{children}</>;
  }

  if (!hydrated || !token) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-sm text-slate-500">Checking session…</div>
      </div>
    );
  }

  return <>{children}</>;
}
