import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { CommandPalette } from "@/components/CommandPalette";
import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { HelpModal } from "@/components/HelpModal";
import { QuickInteractionModal } from "@/components/QuickInteractionModal";
import { ToasterProvider } from "@/components/Toaster";
import { Suspense } from "react";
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
  description:
    "Incremental CRM built with Next.js, FastAPI, SQLAlchemy, and PostgreSQL",
  icons: {
    icon: "/clientflow-logo.svg",
  },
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
      <body className="min-h-full bg-slate-50 font-sans text-slate-900">
        <ConfirmDialogProvider>
          <ToasterProvider>
            <Suspense fallback={null}>
<AppShell>{children}</AppShell>
</Suspense>
            <CommandPalette />
            <HelpModal />
            <QuickInteractionModal />
          </ToasterProvider>
        </ConfirmDialogProvider>
      </body>
    </html>
  );
}
