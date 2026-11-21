"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { synthesizeAndUploadMotionVideo } from "@/lib/client-video-renderer";
import {
  Film,
  Sparkles,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  Play,
  RefreshCw,
  Plug2,
  CalendarClock,
  Zap,
  Send,
  Building2,
  MessagesSquare,
  TerminalSquare,
  ArrowRight,
} from "lucide-react";

interface BriefItem {
  id: string;
  title: string;
  videosPerRun: number;
  intervalHours: number;
  isActive: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  referenceImages: string[];
}

interface ContentItem {
  id: string;
  title: string;
  caption: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  source: "AI_GENERATED" | "MANUAL_UPLOAD";
  status: "PROCESSING" | "READY" | "SCHEDULED" | "PUBLISHED" | "FAILED";
  createdAt: string;
}

interface PublishLog {
  id: string;
  platform: "TIKTOK" | "SHOPEE";
  status: "PENDING" | "SUCCESS" | "FAILED";
  scheduledAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  contentItem?: { id: string; title: string; thumbnailUrl: string | null } | null;
  connectedAccount?: { accountName: string; platform: "TIKTOK" | "SHOPEE" } | null;
}

interface ConnectedAccount {
  id: string;
  accountName: string;
  platform: "TIKTOK" | "SHOPEE";
  isConnected: boolean;
}

interface AiEmployeeSummary {
  id: string;
  name: string;
  nickname: string;
  role: string;
  department: string;
  avatarUrl: string;
  currentTask: string | null;
  shift: {
    statusLabel: string;
    effectiveStatus: string;
    locationStatus: string;
  };
}

export default function DashboardPage() {
  const [briefs, setBriefs] = useState<BriefItem[]>([]);
  const [contents, setContents] = useState<ContentItem[]>([]);
  const [logs, setLogs] = useState<PublishLog[]>([]);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [aiEmployees, setAiEmployees] = useState<AiEmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningCron, setRunningCron] = useState(false);
  const [countdown, setCountdown] = useState<string>("00:00:00");

  const loadDashboardData = useCallback(async () => {
    try {
      const [bRes, cRes, pRes, iRes, oRes] = await Promise.all([
        fetch("/api/briefs"),
        fetch("/api/storage"),
        fetch("/api/publish"),
        fetch("/api/integrations"),
        fetch("/api/office/status"),
      ]);

      const [bData, cData, pData, iData, oData] = await Promise.all([
        bRes.json(),
        cRes.json(),
        pRes.json(),
        iRes.json(),
        oRes.json(),
      ]);

      setBriefs(bData.briefs || []);
      setContents(cData.items || []);
      setLogs(pData.logs || []);
      setAccounts(iData.accounts || []);
      setAiEmployees(oData.employees || []);
    } catch {
      toast.error("Gagal memuat ringkasan dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Hitung jadwal generasi AI terdekat dari brief yang aktif di dalam useEffect
  const activeBriefs = briefs.filter((b) => b.isActive);

  useEffect(() => {
    const fallbackTarget = Date.now() + 4 * 3600 * 1000 + 18 * 60 * 1000;

    function updateCountdown() {
      const now = Date.now();
      const timestamps = activeBriefs
        .map((b) => (b.nextRunAt ? new Date(b.nextRunAt).getTime() : null))
        .filter((t): t is number => t !== null && t > now);

      const targetTimestamp =
        timestamps.length > 0 ? Math.min(...timestamps) : fallbackTarget;

      const diff = Math.max(0, targetTimestamp - now);
      const hrs = Math.floor(diff / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);
      setCountdown(
        `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
          2,
          "0"
        )}:${String(secs).padStart(2, "0")}`
      );
    }

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [activeBriefs]);

  async function handleTriggerCronNow() {
    setRunningCron(true);
    const toastId = toast.loading(
      "Menjalankan AI Generation Engine untuk semua Brief aktif..."
    );
    try {
      const res = await fetch("/api/cron/generate-content?force=true", {
        method: "POST",
        headers: { "x-manual-cron-trigger": "true" },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menjalankan cron");

      if (Array.isArray(data.items) && data.items.length > 0) {
        const itemsToRender = data.items.filter(
          (it: {
            needsClientMotionRender?: boolean;
            referenceImages?: string[];
          }) =>
            it.needsClientMotionRender &&
            Array.isArray(it.referenceImages) &&
            it.referenceImages.length > 0
        );

        if (itemsToRender.length > 0) {
          toast.loading(
            `Merender ${itemsToRender.length} video 9:16 dari foto referensi...`,
            { id: toastId }
          );
          for (const it of itemsToRender) {
            await synthesizeAndUploadMotionVideo({
              contentItemId: it.id,
              title: it.title,
              promptTemplate: it.promptTemplate,
              referenceImages: it.referenceImages,
              variationIndex: it.variationIndex ?? 0,
            });
          }
        }
      }

      toast.success(
        `Berhasil membuat ${data.totalVideosGenerated} video baru dari ${data.processedBriefs} Brief aktif!`,
        { id: toastId }
      );
      await loadDashboardData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memicu generasi AI",
        { id: toastId }
      );
    } finally {
      setRunningCron(false);
    }
  }

  const totalVideosPerCycle = activeBriefs.reduce(
    (acc, item) => acc + item.videosPerRun,
    0
  );
  const aiGeneratedCount = contents.filter(
    (c) => c.source === "AI_GENERATED"
  ).length;
  const publishedOrScheduledCount = contents.filter(
    (c) => c.status === "PUBLISHED" || c.status === "SCHEDULED"
  ).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Automated AI Video Pipeline & Repliz Publisher</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Command Center Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Monitor produksi video AI setiap 6 jam, penyimpanan konten vertikal
            9:16, dan status distribusi ke TikTok & Shopee.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleTriggerCronNow}
            disabled={runningCron}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-400 hover:to-violet-400 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${runningCron ? "animate-spin" : ""}`}
            />
            <span>
              {runningCron
                ? "Generating AI Videos..."
                : "Run 6h AI Cycle Now"}
            </span>
          </button>
        </div>
      </div>

      {/* Bento Grid KPI Cards */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-2xl border border-white/[0.08] bg-[#111113] p-5"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* KPI 1: Total Content Storage */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113] p-5 transition hover:border-indigo-500/40"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">
                Total Konten di Storage
              </span>
              <div className="rounded-xl bg-indigo-500/15 p-2 text-indigo-400">
                <Film className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">
              {contents.length}
            </p>
            <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
              <span>
                <strong className="text-indigo-400 tabular-nums">
                  {aiGeneratedCount}
                </strong>{" "}
                AI •{" "}
                <strong className="text-zinc-200 tabular-nums">
                  {contents.length - aiGeneratedCount}
                </strong>{" "}
                Manual
              </span>
              <Link
                href="/storage"
                className="inline-flex items-center gap-1 text-indigo-400 hover:underline"
              >
                Buka <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </motion.div>

          {/* KPI 2: Active Briefs */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113] p-5 transition hover:border-violet-500/40"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">
                AI Brief Aktif
              </span>
              <div className="rounded-xl bg-violet-500/15 p-2 text-violet-400">
                <Sparkles className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">
              {activeBriefs.length}{" "}
              <span className="text-sm font-normal text-zinc-500">
                / {briefs.length} brief
              </span>
            </p>
            <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
              <span>
                Output:{" "}
                <strong className="text-violet-300 tabular-nums">
                  {totalVideosPerCycle} video
                </strong>{" "}
                / 6 jam
              </span>
              <Link
                href="/briefs"
                className="inline-flex items-center gap-1 text-violet-400 hover:underline"
              >
                Kelola <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </motion.div>

          {/* KPI 3: Live Countdown Timer */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/15 via-[#111113] to-violet-500/10 p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-indigo-300">
                Jadwal Generasi AI Berikutnya
              </span>
              <div className="rounded-xl bg-indigo-500/20 p-2 text-indigo-300">
                <Clock className="h-4 w-4 animate-pulse" />
              </div>
            </div>
            <p className="mt-3 font-mono text-3xl font-bold tracking-wider text-white tabular-nums">
              {countdown}
            </p>
            <div className="mt-3 flex items-center justify-between text-xs text-indigo-200/80">
              <span>Siklus Otomatis Tiap 6 Jam</span>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                CRON READY
              </span>
            </div>
          </motion.div>

          {/* KPI 4: Repliz Upload Status */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113] p-5 transition hover:border-emerald-500/40"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">
                Distribusi TikTok & Shopee
              </span>
              <div className="rounded-xl bg-emerald-500/15 p-2 text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">
              {publishedOrScheduledCount}
            </p>
            <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
              <span>
                <strong className="text-emerald-400 tabular-nums">
                  {accounts.filter((a) => a.isConnected).length}
                </strong>{" "}
                Akun Repliz Terhubung
              </span>
              <Link
                href="/integrations"
                className="inline-flex items-center gap-1 text-emerald-400 hover:underline"
              >
                Integrasi <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </motion.div>
        </div>
      )}

      {/* AI Employee Team & Virtual Office Bento Banner */}
      <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#111113] via-[#14121C] to-[#111113] p-5 shadow-xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.06] pb-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">
                  Nexora Studio AI Employee Team (9 Staff)
                </h2>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400 ring-1 ring-emerald-500/30">
                  ONLINE & ACTIVE
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Pusat kolaborasi CEO: Konten, Marketing & IT Server Room siap
                eksekusi otomatis
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/office/meeting"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/20"
            >
              <MessagesSquare className="h-3.5 w-3.5" />
              <span>Rapat Tim</span>
            </Link>
            <Link
              href="/office/it-desk"
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
            >
              <TerminalSquare className="h-3.5 w-3.5" />
              <span>IT Desk</span>
            </Link>
            <Link
              href="/office"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 shadow-md shadow-indigo-500/20"
            >
              <span>Virtual Office</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* 9 Employee Mini Avatars Grid */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-9">
          {(aiEmployees.length > 0
            ? aiEmployees
            : [
                {
                  id: "1",
                  name: "Muhammad Toyibul",
                  nickname: "Ibul",
                  role: "Chief Strategist",
                  avatarUrl:
                    "https://api.dicebear.com/9.x/notionists/svg?seed=Toyibul&backgroundColor=6366f1",
                  currentTask: "Koordinasi harian",
                  shift: {
                    statusLabel: "Di Kantor",
                    effectiveStatus: "WORKING",
                    locationStatus: "AT_OFFICE",
                  },
                },
              ]
          ).map((emp) => (
            <Link
              key={emp.id}
              href="/office"
              className="group flex flex-col items-center rounded-xl border border-white/[0.04] bg-black/25 p-2 text-center transition hover:border-indigo-500/40 hover:bg-white/[0.03]"
            >
              <div className="relative">
                <img
                  src={emp.avatarUrl}
                  alt={emp.nickname}
                  className="h-10 w-10 rounded-xl bg-zinc-800 object-cover ring-1 ring-white/10 group-hover:ring-indigo-400 transition"
                />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#111113] bg-emerald-400" />
              </div>
              <p className="mt-1.5 truncate text-[11px] font-bold text-zinc-200 w-full group-hover:text-indigo-300">
                {emp.nickname}
              </p>
              <p className="truncate text-[9px] text-zinc-500 w-full">
                {emp.role.split(" ")[0]}
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* Main Bento Middle Section: Recent Videos + Repliz Publish Logs */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Latest 9:16 Videos in Storage */}
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111113] p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                Konten Video Terbaru (9:16)
              </h2>
              <p className="text-xs text-zinc-400">
                Hasil generasi AI & unggahan manual yang siap dipublikasikan ke
                TikTok/Shopee
              </p>
            </div>
            <Link
              href="/storage"
              className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.08]"
            >
              <span>Lihat Semua</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="aspect-[9/16] animate-pulse rounded-xl bg-white/[0.04]"
                />
              ))}
            </div>
          ) : contents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-12 text-center">
              <Film className="h-8 w-8 text-zinc-500" />
              <p className="mt-2 text-sm font-medium text-zinc-300">
                Belum ada video di Content Storage
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Klik tombol Run 6h AI Cycle Now atau unggah video manual.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
              {contents.slice(0, 3).map((item) => (
                <Link
                  key={item.id}
                  href={`/storage?publish=${item.id}`}
                  className="group relative aspect-[9/16] overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-900"
                >
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-zinc-900">
                      <Play className="h-8 w-8 text-zinc-600" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

                  {/* Top Badges */}
                  <div className="absolute left-2.5 right-2.5 top-2.5 flex items-center justify-between gap-1">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md ${
                        item.source === "AI_GENERATED"
                          ? "bg-indigo-500/80 text-white"
                          : "bg-zinc-800/85 text-zinc-200"
                      }`}
                    >
                      {item.source === "AI_GENERATED" ? "✨ AI" : "Manual"}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        item.status === "PUBLISHED"
                          ? "bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-500/40"
                          : item.status === "SCHEDULED"
                          ? "bg-amber-500/25 text-amber-300 ring-1 ring-amber-500/40"
                          : "bg-white/15 text-white"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  {/* Bottom Info */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5">
                    <p className="line-clamp-2 text-xs font-semibold leading-snug text-white">
                      {item.title}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-indigo-300">
                      <Send className="h-3 w-3" /> Publish / Schedule →
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right 5 cols: Recent Activity & Publish Logs to TikTok / Shopee */}
        <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-white/[0.08] bg-[#111113] p-5 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">
                  Status Upload Terakhir (Repliz)
                </h2>
                <p className="text-xs text-zinc-400">
                  Log distribusi otomatis ke TikTok & Shopee Video
                </p>
              </div>
              <Plug2 className="h-4 w-4 text-indigo-400" />
            </div>

            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-16 animate-pulse rounded-xl bg-white/[0.04]"
                  />
                ))}
              </div>
            ) : logs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 p-6 text-center">
                <CalendarClock className="mx-auto h-7 w-7 text-zinc-500" />
                <p className="mt-2 text-xs font-medium text-zinc-300">
                  Belum ada riwayat upload ke TikTok / Shopee
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {logs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {log.platform === "TIKTOK" ? (
                          <span className="inline-flex items-center rounded-md bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300 ring-1 ring-pink-500/30">
                            TikTok
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-[#EE4D2D]/20 px-2 py-0.5 text-[10px] font-bold text-[#ff7659] ring-1 ring-[#EE4D2D]/40">
                            Shopee
                          </span>
                        )}
                        <span className="truncate text-xs font-medium text-zinc-300">
                          {log.connectedAccount?.accountName || "Repliz Account"}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-zinc-400">
                        {log.contentItem?.title || "Video Content"}
                      </p>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          log.status === "SUCCESS"
                            ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                            : log.status === "PENDING"
                            ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                            : "bg-red-500/15 text-red-300 ring-1 ring-red-500/30"
                        }`}
                      >
                        {log.status === "SUCCESS"
                          ? "PUBLISHED"
                          : log.status === "PENDING"
                          ? "SCHEDULED"
                          : "FAILED"}
                      </span>
                      <p className="mt-1 text-[10px] text-zinc-500 tabular-nums">
                        {new Date(
                          log.publishedAt || log.scheduledAt || log.createdAt
                        ).toLocaleTimeString("id-ID", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Link to Classic Menu Konten */}
          <div className="rounded-xl border border-indigo-500/20 bg-gradient-to-r from-indigo-500/10 to-violet-500/10 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Zap className="h-4 w-4 text-indigo-400" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    Menu Produksi Konten (Task Pool & Request)
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Hasil konversi HTML statis Menu Konten tersedia di tab
                    Pipeline Produksi
                  </p>
                </div>
              </div>
              <Link
                href="/produksi"
                className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                Buka →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
