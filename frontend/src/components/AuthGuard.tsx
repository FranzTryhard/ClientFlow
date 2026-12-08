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
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
        Loading workspace…
      </div>
    );
  }

  return <>{children}</>;
}
