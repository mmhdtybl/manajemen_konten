"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { NexoraLogo } from "@/components/ui/nexora-logo";
import {
  LayoutDashboard,
  Sparkles,
  Film,
  Plug2,
  Plus,
  Upload,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Cpu,
  ChevronRight,
  Radio,
  Layers,
  Building2,
  MessagesSquare,
  TerminalSquare,
  Activity,
  Clock,
  Video,
  Calendar,
  Settings,
} from "lucide-react";

const WORKSPACE_ITEMS = [
  {
    href: "/",
    label: "Dashboard",
    description: "Bento Overview & Jadwal AI",
    icon: LayoutDashboard,
  },
  {
    href: "/briefs",
    label: "AI Briefs",
    description: "Prompt Template & Siklus 6 Jam",
    icon: Sparkles,
  },
  {
    href: "/storage",
    label: "Content Storage",
    description: "9:16 Video & Repliz Publish",
    icon: Film,
  },
  {
    href: "/integrations",
    label: "Integrations",
    description: "Gemini Engine & Repliz API",
    icon: Plug2,
  },
];

const VIRTUAL_COMPANY_ITEMS = [
  {
    href: "/office",
    label: "Virtual Office",
    description: "9 AI Staff & Peta Tracker Pulang",
    icon: Building2,
    exact: true,
  },
  {
    href: "/office/meeting",
    label: "Meeting Room",
    description: "Ruang Diskusi CEO & @Mention",
    icon: MessagesSquare,
  },
  {
    href: "/office/it-desk",
    label: "IT Control Desk",
    description: "4 Staf IT, Log & Patch Kode",
    icon: TerminalSquare,
  },
  {
    href: "/office/activity",
    label: "Activity Log",
    description: "Live Timeline Pekerjaan AI",
    icon: Activity,
  },
];

const SECONDARY_ITEMS = [
  {
    href: "/konten",
    label: "Manajemen Konten",
    description: "Katalog & Status Konten Manual",
    icon: Video,
  },
  {
    href: "/produksi",
    label: "Pipeline Produksi",
    description: "Pool Tugas Shoot, Edit & Review",
    icon: Layers,
  },
  {
    href: "/kalender",
    label: "Kalender Konten",
    description: "Jadwal Publikasi Bulanan",
    icon: Calendar,
  },
  {
    href: "/dashboard",
    label: "Ringkasan Klasik",
    description: "Metrik & Progres Pipeline",
    icon: LayoutDashboard,
  },
  {
    href: "/pengaturan",
    label: "Pengaturan Akun",
    description: "Profil & Keamanan Akun",
    icon: Settings,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [wibClock, setWibClock] = useState<string>("14:00:00 WIB");

  useEffect(() => {
    setMounted(true);

    function tickWib() {
      try {
        const formatted = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(new Date());
        setWibClock(`${formatted} WIB`);
      } catch {
        setWibClock("14:00:00 WIB");
      }
    }

    tickWib();
    const timer = setInterval(tickWib, 1000);
    return () => clearInterval(timer);
  }, []);

  if (pathname.startsWith("/login") || pathname.startsWith("/register")) {
    return <>{children}</>;
  }

  const allNavs = [
    ...VIRTUAL_COMPANY_ITEMS,
    ...WORKSPACE_ITEMS,
    ...SECONDARY_ITEMS,
    {
      href: "/konten/baru",
      label: "Buat Konten Baru",
      description: "Formulir Tambah Konten",
      icon: Plus,
    },
  ];
  const currentNav =
    allNavs.find((item) =>
      "exact" in item && item.exact
        ? pathname === item.href
        : item.href === "/"
        ? pathname === "/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) || {
      href: pathname,
      label: "Workspace",
      description: "Nexora Studio",
      icon: LayoutDashboard,
    };

  const isVirtualCompanySection = pathname.startsWith("/office");
  const sectionLabel = isVirtualCompanySection
    ? "Virtual Company"
    : SECONDARY_ITEMS.some(
        (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
      )
    ? "Menu Klasik"
    : "Workspace";

  return (
    <div className="flex min-h-screen bg-[#09090B] text-zinc-100">
      {/* Collapsible Sidebar */}
      <aside
        className={`sticky top-0 z-40 flex h-screen shrink-0 flex-col border-r border-white/[0.08] bg-[#0D0D10] transition-all duration-300 ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
          <Link href="/" className="overflow-hidden">
            <NexoraLogo collapsed={collapsed} />
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? "Perluas Sidebar" : "Kecilkan Sidebar"}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-200"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
          {!collapsed && (
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Workspace
            </p>
          )}
          {WORKSPACE_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-indigo-500/20 to-violet-500/10 text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] ring-1 ring-indigo-500/30"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-indigo-400 to-violet-500" />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive
                      ? "text-indigo-400"
                      : "text-zinc-400 group-hover:text-zinc-200"
                  }`}
                />
                {!collapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate leading-none">{item.label}</p>
                    <p className="mt-1 truncate text-[11px] font-normal text-zinc-500">
                      {item.description}
                    </p>
                  </div>
                )}
              </Link>
            );
          })}

          <div className="my-3.5 border-t border-white/[0.06]" />

          {!collapsed && (
            <div className="flex items-center justify-between px-2.5 pb-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
                Virtual Company
              </p>
              <span className="rounded-full bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-bold text-indigo-300 ring-1 ring-indigo-500/30">
                9 AI STAFF
              </span>
            </div>
          )}
          {VIRTUAL_COMPANY_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-indigo-500/20 to-violet-500/10 text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] ring-1 ring-indigo-500/30"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-indigo-400 to-violet-500" />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive
                      ? "text-indigo-400"
                      : "text-zinc-400 group-hover:text-zinc-200"
                  }`}
                />
                {!collapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate leading-none">{item.label}</p>
                    <p className="mt-1 truncate text-[11px] font-normal text-zinc-500">
                      {item.description}
                    </p>
                  </div>
                )}
              </Link>
            );
          })}

          <div className="my-3.5 border-t border-white/[0.06]" />

          {!collapsed && (
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Menu Klasik
            </p>
          )}
          {SECONDARY_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition ${
                  isActive
                    ? "bg-white/10 text-white font-semibold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    isActive ? "text-emerald-400" : "text-zinc-400 group-hover:text-zinc-200"
                  }`}
                />
                {!collapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate leading-none">{item.label}</p>
                    <p className="mt-1 truncate text-[10px] font-normal text-zinc-500">
                      {item.description}
                    </p>
                  </div>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom AI Engine & Shift Status Card */}
        <div className="border-t border-white/[0.08] p-3">
          <div
            className={`rounded-xl border border-white/[0.08] bg-[#111113] p-3 ${
              collapsed ? "flex justify-center" : ""
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
              </span>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-zinc-200">
                      9 AI Employees Online
                    </p>
                    <Cpu className="h-3.5 w-3.5 text-indigo-400" />
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-zinc-400">
                    Shift 12:00–21:00 WIB • Cron 6h
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#09090B]/85 px-6 backdrop-blur-md">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-xs font-medium text-zinc-500">
              {sectionLabel}
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
            <span className="font-semibold text-zinc-100">
              {currentNav.label}
            </span>
          </div>

          {/* Right Quick Actions, Real-Time WIB Clock & Status */}
          <div className="flex items-center gap-2.5">
            {/* Real-Time WIB Clock */}
            <div className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#111113] px-3 py-1.5 text-xs font-semibold text-zinc-200 tabular-nums lg:flex">
              <Clock className="h-3.5 w-3.5 text-indigo-400" />
              <span>{wibClock}</span>
            </div>

            {/* Live AI Process Indicator */}
            <div className="hidden items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300 xl:flex">
              <Radio className="h-3.5 w-3.5 animate-pulse text-indigo-400" />
              <span>Gemini AI & Cron 6h Ready</span>
            </div>

            <Link
              href="/briefs?new=1"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:from-indigo-400 hover:to-violet-400"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ New Brief</span>
            </Link>

            <Link
              href="/storage?upload=1"
              className="hidden items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#111113] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.06] sm:inline-flex"
            >
              <Upload className="h-3.5 w-3.5 text-indigo-400" />
              <span>Upload Video</span>
            </Link>

            <Link
              href="/office/meeting?new=1"
              className="hidden items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20 md:inline-flex"
            >
              <MessagesSquare className="h-3.5 w-3.5 text-violet-400" />
              <span>Start Meeting</span>
            </Link>

            {mounted && (
              <button
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                title="Toggle Dark / Light Mode"
                className="rounded-xl border border-white/[0.08] bg-[#111113] p-2 text-zinc-400 transition hover:border-white/20 hover:text-zinc-100"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-400" />
                )}
              </button>
            )}
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 px-6 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
