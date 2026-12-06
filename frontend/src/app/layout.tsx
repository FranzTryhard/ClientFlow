import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { GlobalSearch } from "@/components/GlobalSearch";
import { NotificationBell } from "@/components/NotificationBell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CommandPalette } from "@/components/CommandPalette";
import { HelpModal } from "@/components/HelpModal";
import { ToasterProvider } from "@/components/Toaster";
import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "ClientFlow CRM",
    template: "%s | ClientFlow CRM",
  },
  description: "Incremental CRM built with Next.js, FastAPI, SQLAlchemy, and PostgreSQL",
};

const PRIMARY_NAV = [
  { href: "/", label: "Overview" },
  { href: "/customers", label: "Customers" },
  { href: "/deals", label: "Deals" },
  { href: "/tasks", label: "Tasks" },
  { href: "/reports", label: "Reports" },
];

const MORE_NAV = [
  { href: "/activities", label: "Activity" },
  { href: "/attachments", label: "Attachments" },
  { href: "/views", label: "Views" },
  { href: "/calendar", label: "Calendar" },
  { href: "/emails", label: "Email" },
  { href: "/import", label: "Import" },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 dark:bg-slate-800 font-sans text-slate-900 dark:text-slate-100">
        <header className="border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <div className="mx-auto flex max-w-7xl items-center gap-6 px-6 py-3">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
                CF
              </span>
              ClientFlow
            </Link>

            <nav className="hidden items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-400 lg:flex">
              {PRIMARY_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-3 py-1.5 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  {item.label}
                </Link>
              ))}
              <details className="group relative">
                <summary className="cursor-pointer list-none rounded-md px-3 py-1.5 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100">
                  More
                </summary>
                <div className="absolute right-0 top-full z-50 mt-1 w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  {MORE_NAV.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="block px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </details>
            </nav>

            <div className="ml-auto flex items-center gap-3">
              <GlobalSearch />
              <NotificationBell />
              <ThemeToggle />
              <Link
                href="/login"
                className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                Sign in
              </Link>
              <Link
                href="/customers/new"
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                New Customer
              </Link>
            </div>
          </div>
        </header>

        <ConfirmDialogProvider>
        <ToasterProvider>
          <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
          <CommandPalette />
          <HelpModal />
        </ToasterProvider>
      </ConfirmDialogProvider>
      </body>
    </html>
  );
}