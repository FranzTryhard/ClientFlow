"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuthToken } from "@/lib/api";

const PUBLIC_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"];

function isPublicPath(p: string) {
  return PUBLIC_PATHS.some((x) => p === x || p.startsWith(x + "/"));
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pathname, setPathname] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const p = window.location.pathname;
    setPathname(p);
    if (isPublicPath(p)) {
      setReady(true);
      return;
    }
    if (!getAuthToken()) {
      router.replace("/login");
    } else {
      setReady(true);
    }
  }, [router]);

  if (!pathname) return null;
  if (!ready && !isPublicPath(pathname)) return null;

  return <>{children}</>;
}
