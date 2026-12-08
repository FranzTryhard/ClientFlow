"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import { AuthGuard, isPublicPath } from "@/components/AuthGuard";
import { GlobalSearch } from "@/components/GlobalSearch";
import { NotificationBell } from "@/components/NotificationBell";
import { UserMenu } from "@/components/UserMenu";
import {
  ActivityIcon,
  BarChartIcon,
  BookmarkIcon,
  BriefcaseIcon,
  CalendarIcon,
  CheckSquareIcon,
  CloseIcon,
  LayoutDashboardIcon,
  MailIcon,
  MenuIcon,
  MessageSquareIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PaperclipIcon,
  PlusIcon,
  SettingsIcon,
  TrashIcon,
  UploadIcon,
  UsersIcon,
} from "@/components/ui/Icons";

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  matchPrefix?: boolean;
}

const CORE_NAV: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboardIcon },
  { href: "/customers", label: "Customers", icon: UsersIcon, matchPrefix: true },
  { href: "/deals", label: "Deals", icon: BriefcaseIcon, matchPrefix: true },
  { href: "/tasks", label: "Tasks", icon: CheckSquareIcon, matchPrefix: true },
  { href: "/reports", label: "Reports", icon: BarChartIcon, matchPrefix: true },
];

const WORKSPACE_NAV: NavItem[] = [
  { href: "/activities", label: "Activity", icon: ActivityIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/views", label: "Saved Views", icon: BookmarkIcon },
  { href: "/emails", label: "Email", icon: MailIcon },
  { href: "/import", label: "Import CSV", icon: UploadIcon },
  { href: "/attachments", label: "Attachments", icon: PaperclipIcon },
  { href: "/trash", label: "Trash", icon: TrashIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

function isNavActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/") return pathname === "/";
  if (item.matchPrefix) {
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }
  return pathname === item.href;
}

function SidebarNav({
  collapsed,
  pathname,
  onNavigate,
}: {
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
}) {
  const renderGroup = (title: string, items: NavItem[]) => (
    <div className="space-y-1">
      {!collapsed && (
        <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </div>
      )}
      {items.map((item) => {
        const active = isNavActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            aria-current={active ? "page" : undefined}
            className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-150 active:scale-[0.98] ${
              collapsed ? "justify-center px-2" : "hover:translate-x-0.5"
            } ${
              active
                ? "bg-blue-50 font-medium text-blue-700 shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-110 ${
                active ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"
              }`}
            />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </div>
  );

  return (
    <nav aria-label="Primary navigation" className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
      {renderGroup("Core", CORE_NAV)}
      <div className="border-t border-slate-100 pt-2">
        {renderGroup("Workspace", WORKSPACE_NAV)}
      </div>
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const publicRoute = isPublicPath(pathname);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  if (publicRoute) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-14 max-w-5xl items-center px-6">
            <Link
              href="/login"
              className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
                CF
              </span>
              ClientFlow
            </Link>
          </div>
        </header>
        <main className="flex-1 px-4 py-8 sm:px-6">
          <AuthGuard>{children}</AuthGuard>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-blue-600 focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 ${
          collapsed ? "lg:w-16" : "lg:w-60"
        }`}
      >
        <div
          className={`flex h-14 items-center border-b border-slate-200 px-3 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!collapsed && (
            <Link
              href="/"
              className="flex items-center gap-2.5 px-1 text-sm font-semibold tracking-tight text-slate-900"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
                CF
              </span>
              <span>ClientFlow</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="cf-press inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            {collapsed ? (
              <PanelLeftOpenIcon className="h-4 w-4" />
            ) : (
              <PanelLeftCloseIcon className="h-4 w-4" />
            )}
          </button>
        </div>

        <SidebarNav collapsed={collapsed} pathname={pathname} />

        {!collapsed && (
          <div className="border-t border-slate-100 p-3">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("cf:open-help"))}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-50 hover:text-slate-700"
            >
              <span>Shortcuts</span>
              <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px]">
                ?
              </kbd>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile / Tablet Slide-over Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="animate-cf-fade-in fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="animate-cf-slide-left relative z-10 flex w-64 max-w-[80vw] flex-col border-r border-slate-200 bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
                  CF
                </span>
                <span>ClientFlow</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-slate-100 p-3 sm:hidden">
              <GlobalSearch onNavigate={() => setMobileOpen(false)} />
            </div>

            <SidebarNav
              collapsed={false}
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main Content Area with Sticky Top Utility Bar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 lg:hidden"
            >
              <MenuIcon className="h-4 w-4" />
            </button>

            <GlobalSearch className="hidden w-full max-w-md sm:block" />

            <div className="ml-auto flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("cf:open-quick-interaction"))}
                className="cf-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 hover:shadow-xs"
              >
                <PlusIcon className="h-3.5 w-3.5 text-blue-600" />
                <MessageSquareIcon className="h-3.5 w-3.5 text-slate-400 sm:hidden" />
                <span className="hidden sm:inline">Log Interaction</span>
              </button>
              <NotificationBell />
              <UserMenu />
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          <AuthGuard>{children}</AuthGuard>
        </main>
      </div>
    </div>
  );
}
