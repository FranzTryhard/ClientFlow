import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { GlobalSearch } from "@/components/GlobalSearch";
import { NotificationBell } from "@/components/NotificationBell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CommandPalette } from "@/components/CommandPalette";
import { HelpModal } from "@/components/HelpModal";
import { ToasterProvider } from "@/components/Toaster";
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
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2.5 sm:px-6">
            <Link
              href="/"
              className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
                CF
              </span>
              ClientFlow
            </Link>

            <GlobalSearch />
            <NotificationBell />
            <ThemeToggle />

            <nav className="flex items-center gap-3 text-sm font-medium text-slate-600 dark:text-slate-400">
              <Link href="/" className="hover:text-slate-900 dark:text-slate-100">
                Overview
              </Link>
              <Link href="/customers" className="hover:text-slate-900 dark:text-slate-100">
                Customers
              </Link>
              <Link href="/deals" className="hover:text-slate-900 dark:text-slate-100">
                Deals
              </Link>
              <Link href="/tasks" className="hover:text-slate-900 dark:text-slate-100">
                Tasks
              </Link>
              <Link href="/reports" className="hover:text-slate-900 dark:text-slate-100">
                Reports
              </Link>
              <Link href="/activities" className="hover:text-slate-900 dark:text-slate-100">
                Activity
              </Link>
              <Link href="/attachments" className="hover:text-slate-900 dark:text-slate-100">
                Attachments
              </Link>
              <Link href="/views" className="hover:text-slate-900 dark:text-slate-100">
                Views
              </Link>
              <Link href="/calendar" className="hover:text-slate-900 dark:text-slate-100">
                Calendar
              </Link>
              <Link href="/emails" className="hover:text-slate-900 dark:text-slate-100">
                Email
              </Link>
              <Link href="/import" className="hover:text-slate-900 dark:text-slate-100">
                Import
              </Link>
              <Link href="/login" className="hover:text-slate-900 dark:text-slate-100">
                Sign in
              </Link>
              <Link
                href="/customers/new"
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-700"
              >
                New Customer
              </Link>
            </nav>
          </div>
        </header>

        <ToasterProvider>
          <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
          <CommandPalette />
          <HelpModal />
        </ToasterProvider>
      </body>
    </html>
  );
}
