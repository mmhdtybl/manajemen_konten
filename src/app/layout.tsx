import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AppShell } from "@/components/app-shell";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Nexora Studio — AI Content Management & Auto-Upload Platform",
  description:
    "Nexora Studio: Platform otomatisasi produksi video vertikal AI 9:16 (siklus 6 jam), Content Storage, Virtual Office & distribusi multi-channel ke TikTok & Shopee via Repliz API.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning className={jakarta.variable}>
      <body className="min-h-screen bg-[#09090B] font-sans text-zinc-100 antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        <ThemeProvider>
          <Suspense fallback={<div className="min-h-screen bg-[#09090B]" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
