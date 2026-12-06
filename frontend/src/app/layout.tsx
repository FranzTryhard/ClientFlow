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

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/deals", label: "Deals", icon: "handshake" },
  { href: "/customers", label: "Contacts", icon: "group" },
  { href: "/tasks", label: "Tasks", icon: "check_box" },
  { href: "/activities", label: "Activity", icon: "history" },
  { href: "/calendar", label: "Calendar", icon: "calendar_month" },
  { href: "/emails", label: "Email", icon: "mail" },
  { href: "/reports", label: "Reports", icon: "bar_chart" },
];

const MORE_ITEMS = [
  { href: "/attachments", label: "Attachments", icon: "attach_file" },
  { href: "/views", label: "Views", icon: "view_list" },
  { href: "/import", label: "Import", icon: "upload" },
  { href: "/search", label: "Search", icon: "search" },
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
      <body className="min-h-full bg-light-surface dark:bg-dark-surface font-body text-light-on-surface dark:text-dark-on-surface">
        <ToasterProvider>
          <div className="min-h-screen flex">
            {/* Sidebar */}
            <aside className="hidden md:flex w-60 shrink-0 flex-col justify-between bg-light-surface-container-low dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant p-4">
              <div className="flex flex-col gap-6">
                <Link href="/" className="flex items-center gap-2 px-2 pt-1">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded bg-brand-blue text-light-on-primary text-xs font-bold">
                    CF
                  </span>
                  <span className="font-headline text-title-md">ClientFlow</span>
                </Link>
                <nav aria-label="Main navigation" className="flex flex-col gap-1">
                  {NAV_ITEMS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center gap-3 px-3 py-2 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span className="font-label text-label-lg">{item.label}</span>
                    </Link>
                  ))}
                  <details className="group">
                    <summary className="flex items-center gap-3 px-3 py-2 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer list-none">
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">more_horiz</span>
                      <span className="font-label text-label-lg">More</span>
                    </summary>
                    <div className="ml-4 mt-1 flex flex-col gap-1">
                      {MORE_ITEMS.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          className="flex items-center gap-3 px-3 py-2 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            {item.icon}
                          </span>
                          <span className="font-label text-label-md">{item.label}</span>
                        </Link>
                      ))}
                    </div>
                  </details>
                </nav>
              </div>
              <div className="flex flex-col gap-2 pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <ThemeToggle />
                <Link href="/login" className="flex items-center gap-3 px-3 py-2 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">logout</span>
                  <span className="font-label text-label-lg">Sign in</span>
                </Link>
              </div>
            </aside>

            {/* Main area */}
            <div className="flex-1 flex flex-col min-w-0">
              {/* Top header */}
              <header className="h-16 px-6 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1">
                  <GlobalSearch />
                </div>
                <div className="flex items-center gap-2">
                  <NotificationBell />
                  <Link
                    href="/customers/new"
                    className="inline-flex items-center gap-1 h-9 px-4 rounded bg-brand-blue text-light-on-primary text-sm font-medium hover:bg-light-primary transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">add</span>
                    New Customer
                  </Link>
                </div>
              </header>

              <main className="flex-1 mx-auto w-full max-w-[1440px] px-6 py-8">
                {children}
              </main>
            </div>
          </div>
          <CommandPalette />
          <HelpModal />
        </ToasterProvider>
      </body>
    </html>
  );
}