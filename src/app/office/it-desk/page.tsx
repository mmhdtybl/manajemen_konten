"use client";

import React, { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  TerminalSquare,
  Server,
  Database,
  HardDrive,
  Cpu,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Bug,
  Sparkles,
  Plus,
  Copy,
  Check,
  Code2,
  X,
} from "lucide-react";

interface ItStaff {
  id: string;
  name: string;
  nickname: string;
  role: string;
  avatarUrl: string;
  department: string;
  currentTask: string | null;
}

interface SystemLog {
  id: string;
  level: "INFO" | "WARN" | "ERROR";
  source: "CRON" | "REPLIZ" | "STORAGE" | "UI" | "API";
  message: string;
  stackTrace: string | null;
  isResolved: boolean;
  createdAt: string;
}

interface ItTicket {
  id: string;
  title: string;
  type: "BUG" | "FEATURE";
  category: "FRONTEND" | "BACKEND" | "ARCHITECTURE" | "QA";
  description: string;
  assignedToId: string;
  aiDiagnosis: string | null;
  suggestedPatch: string | null;
  reviewNote: string | null;
  status: "OPEN" | "ANALYZING" | "IN_REVIEW" | "RESOLVED";
  createdAt: string;
  assignedTo?: ItStaff | null;
}

interface SystemHealth {
  database: { status: string; detail: string };
  storage: { status: string; detail: string };
  repliz: { status: string; detail: string };
  geminiAi: { status: string; detail: string };
  cron: { status: string; lastRunAt: string; activeBriefsCount: number };
}

export default function ItDeskPage() {
  const [itStaff, setItStaff] = useState<ItStaff[]>([]);
  const [tickets, setTickets] = useState<ItTicket[]>([]);
  const [systemLogs, setSystemLogs] = useState<SystemLog[]>([]);
  const [health, setHealth] = useState<SystemHealth | null>(null);

  // Selected ticket for modal / drawer
  const [selectedTicket, setSelectedTicket] = useState<ItTicket | null>(null);
  const [diagnosingLogId, setDiagnosingLogId] = useState<string | null>(null);
  const [copiedPatch, setCopiedPatch] = useState(false);

  // Create manual ticket modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [ticketTitle, setTicketTitle] = useState("");
  const [ticketCategory, setTicketCategory] = useState<
    "FRONTEND" | "BACKEND" | "ARCHITECTURE" | "QA"
  >("BACKEND");
  const [ticketType, setTicketType] = useState<"BUG" | "FEATURE">("BUG");
  const [ticketDescription, setTicketDescription] = useState("");
  const [creatingTicket, setCreatingTicket] = useState(false);

  const fetchItDeskData = useCallback(async () => {
    try {
      const res = await fetch("/api/it-desk/diagnose");
      const data = await res.json();
      setItStaff(data.itStaff || []);
      setTickets(data.tickets || []);
      setSystemLogs(data.systemLogs || []);
      setHealth(data.health || null);
    } catch {
      toast.error("Gagal memuat status IT Control Desk");
    }
  }, []);

  useEffect(() => {
    fetchItDeskData();
    const timer = setInterval(fetchItDeskData, 10000);
    return () => clearInterval(timer);
  }, [fetchItDeskData]);

  async function handleDiagnoseLog(log: SystemLog) {
    setDiagnosingLogId(log.id);
    try {
      const res = await fetch("/api/it-desk/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DIAGNOSE_LOG",
          logId: log.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mendiagnosis");

      toast.success(
        "Tim IT (Hana, Faiz/Fikri, Bintang) berhasil mendiagnosa log & membuat tiket perbaikan!"
      );
      if (data.ticket) {
        setSelectedTicket(data.ticket);
      }
      fetchItDeskData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mendiagnosis");
    } finally {
      setDiagnosingLogId(null);
    }
  }

  async function handleCreateTicketSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ticketTitle.trim() || !ticketDescription.trim()) {
      toast.error("Judul dan deskripsi wajib diisi");
      return;
    }

    setCreatingTicket(true);
    try {
      const res = await fetch("/api/it-desk/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_TICKET",
          title: ticketTitle,
          type: ticketType,
          category: ticketCategory,
          description: ticketDescription,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat tiket");

      toast.success("Tiket IT berhasil dibuat & didiagnosis oleh tim AI!");
      setIsCreateModalOpen(false);
      setTicketTitle("");
      setTicketDescription("");
      if (data.ticket) {
        setSelectedTicket(data.ticket);
      }
      fetchItDeskData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat tiket");
    } finally {
      setCreatingTicket(false);
    }
  }

  async function handleUpdateTicketStatus(
    ticketId: string,
    status: "OPEN" | "ANALYZING" | "IN_REVIEW" | "RESOLVED"
  ) {
    try {
      const res = await fetch("/api/it-desk/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPDATE_TICKET_STATUS",
          ticketId,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui status");

      toast.success(`Status tiket diubah menjadi ${status}`);
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket(data.ticket);
      }
      fetchItDeskData();
    } catch {
      toast.error("Gagal memperbarui status tiket");
    }
  }

  function handleCopyPatch(patch: string) {
    navigator.clipboard.writeText(patch);
    setCopiedPatch(true);
    toast.success("Code patch disalin ke clipboard!");
    setTimeout(() => setCopiedPatch(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#111113] via-[#12161A] to-[#111113] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400 ring-1 ring-cyan-500/30">
            <TerminalSquare className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white">
                IT Server Room & Control Desk
              </h1>
              <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-300 ring-1 ring-cyan-500/30">
                4 Dedicated AI Engineers
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Bintang (Lead & Architect) • Fikri (Frontend/UI) • Faiz (Backend &
              Repliz) • Hana (QA & Logs)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-cyan-500/20 transition hover:bg-cyan-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+ Buat Tiket Perbaikan</span>
          </button>
        </div>
      </div>

      {/* 1. System Health Monitor Bento Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {/* DB & Hybrid Store */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0E0E11] p-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-zinc-400">
              Database Layer
            </span>
            <Database className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-1 text-xs font-bold text-emerald-400">
            {health?.database.status || "HEALTHY"}
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500 truncate">
            {health?.database.detail || "Supabase PostgreSQL + Local Store"}
          </p>
        </div>

        {/* Supabase Storage */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0E0E11] p-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-zinc-400">
              Storage Buckets
            </span>
            <HardDrive className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-1 text-xs font-bold text-indigo-400">
            {health?.storage.status || "HEALTHY"}
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500 truncate">
            {health?.storage.detail || "reference-images & content-videos"}
          </p>
        </div>

        {/* Repliz API Gateway */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0E0E11] p-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-zinc-400">
              Repliz Gateway
            </span>
            <Server className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-1 text-xs font-bold text-emerald-400">
            {health?.repliz.status || "CONNECTED"}
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500 truncate">
            {health?.repliz.detail || "TikTok & Shopee Video"}
          </p>
        </div>

        {/* Gemini AI Engine */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0E0E11] p-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-zinc-400">
              Gemini AI Engine
            </span>
            <Cpu className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-1 text-xs font-bold text-violet-400">
            {health?.geminiAi.status || "CONNECTED"}
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500 truncate">
            {health?.geminiAi.detail || "Gemini 2.5/3.6 Flash Vision"}
          </p>
        </div>

        {/* 6h Cron Scheduler */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0E0E11] p-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-zinc-400">
              Cron 6h Scheduler
            </span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-1 text-xs font-bold text-amber-400">
            {health?.cron.status || "ACTIVE"}
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-500 truncate">
            {health?.cron.activeBriefsCount || 0} brief aktif terjadwal
          </p>
        </div>
      </div>

      {/* 2. IT Staff Standby Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {itStaff.map((staff) => (
          <div
            key={staff.id}
            className="flex items-center gap-3 rounded-xl border border-cyan-500/20 bg-black/30 p-3"
          >
            <img
              src={staff.avatarUrl}
              alt={staff.nickname}
              className="h-10 w-10 rounded-xl bg-zinc-800 object-cover ring-1 ring-cyan-500/30"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="truncate text-xs font-bold text-white">
                  {staff.name} ({staff.nickname})
                </p>
                <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <p className="truncate text-[11px] text-cyan-400">{staff.role}</p>
              <p className="mt-0.5 truncate text-[10px] text-zinc-400">
                {staff.currentTask || "Standby menangani tiket IT"}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* 3. Main Content: Left IT Tickets Board + Right Live System Logs */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left: IT Tickets Board (2 Cols) */}
        <div className="space-y-4 xl:col-span-2">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E11] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.06] pb-3">
              <div className="flex items-center gap-2">
                <Bug className="h-4 w-4 text-cyan-400" />
                <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                  Daftar Tiket Perbaikan IT & Fitur
                </h2>
              </div>
              <span className="text-xs text-zinc-400">
                {tickets.length} Tiket Terdaftar
              </span>
            </div>

            <div className="space-y-3">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTicket(t)}
                  className={`group relative flex cursor-pointer flex-col justify-between rounded-xl border p-4 transition ${
                    selectedTicket?.id === t.id
                      ? "border-cyan-500/50 bg-cyan-950/20"
                      : "border-white/[0.06] bg-black/20 hover:border-cyan-500/30 hover:bg-white/[0.02]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            t.type === "BUG"
                              ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
                              : "bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30"
                          }`}
                        >
                          {t.type}
                        </span>
                        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                          {t.category}
                        </span>
                        <h3 className="text-xs font-bold text-white group-hover:text-cyan-300 transition">
                          {t.title}
                        </h3>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs text-zinc-400">
                        {t.description}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        t.status === "RESOLVED"
                          ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                          : t.status === "IN_REVIEW"
                          ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                          : "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30"
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.04] pt-2.5 text-[11px] text-zinc-400">
                    <div className="flex items-center gap-2">
                      {t.assignedTo && (
                        <>
                          <img
                            src={t.assignedTo.avatarUrl}
                            alt={t.assignedTo.nickname}
                            className="h-5 w-5 rounded-full bg-zinc-800"
                          />
                          <span>
                            Ditugaskan ke: <b>{t.assignedTo.nickname}</b>
                          </span>
                        </>
                      )}
                    </div>
                    <span className="text-cyan-400 group-hover:underline flex items-center gap-1 font-semibold">
                      Lihat Diagnosa & Code Patch →
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Error & System Logs (1 Col) */}
        <div className="space-y-4 xl:col-span-1">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E11] p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-white/[0.06] pb-2">
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Live System Logs
                </h3>
              </div>
              <span className="text-[10px] text-zinc-500">Auto-Diagnose</span>
            </div>

            <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
              {systemLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-white/[0.06] bg-black/30 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                        log.level === "ERROR"
                          ? "bg-rose-500/20 text-rose-300"
                          : log.level === "WARN"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-indigo-500/20 text-indigo-300"
                      }`}
                    >
                      {log.level} • {log.source}
                    </span>
                    {log.isResolved ? (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-medium">
                        <CheckCircle2 className="h-3 w-3" /> Resolved
                      </span>
                    ) : (
                      <span className="text-[10px] text-amber-400 font-medium">
                        Open
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-zinc-300 leading-snug font-sans">
                    {log.message}
                  </p>

                  {log.stackTrace && (
                    <pre className="overflow-x-auto rounded bg-black/60 p-2 text-[9px] font-mono text-zinc-400">
                      {log.stackTrace}
                    </pre>
                  )}

                  {!log.isResolved && (
                    <button
                      type="button"
                      disabled={diagnosingLogId === log.id}
                      onClick={() => handleDiagnoseLog(log)}
                      className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-600/20 border border-cyan-500/30 py-1 text-[11px] font-semibold text-cyan-300 transition hover:bg-cyan-600/30 disabled:opacity-50"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>
                        {diagnosingLogId === log.id
                          ? "Mendiagnosa dengan Tim IT..."
                          : "Diagnosa dengan Tim IT"}
                      </span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL / DRAWER: TICKET DETAILS, DIAGNOSIS & CODE PATCH */}
      <AnimatePresence>
        {selectedTicket && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-white/[0.1] bg-[#101014] p-6 shadow-2xl"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-bold ${
                        selectedTicket.type === "BUG"
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-indigo-500/20 text-indigo-300"
                      }`}
                    >
                      {selectedTicket.type}
                    </span>
                    <span className="rounded bg-white/[0.08] px-2 py-0.5 text-xs font-semibold text-zinc-300">
                      {selectedTicket.category}
                    </span>
                    <h3 className="text-base font-bold text-white">
                      {selectedTicket.title}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {selectedTicket.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Body: Sequential IT Collaboration Diagnosis */}
              <div className="flex-1 space-y-4 overflow-y-auto py-4">
                {/* 1. Hana QA & Engineer Diagnosis */}
                <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/20 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-cyan-300 mb-2">
                    <Sparkles className="h-4 w-4" />
                    <span>
                      Hasil Diagnosa Kolaborasi Tim IT (Hana + {selectedTicket.assignedTo?.nickname || "Engineer"}):
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed font-sans">
                    {selectedTicket.aiDiagnosis ||
                      "Tim IT sedang mengalisis akar masalah dan dampak sistem..."}
                  </p>
                </div>

                {/* 2. Suggested Code Patch */}
                {selectedTicket.suggestedPatch && (
                  <div className="rounded-xl border border-white/[0.08] bg-black/40 p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                        <Code2 className="h-4 w-4" />
                        <span>Suggested Code Patch (Siap Digunakan):</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyPatch(selectedTicket.suggestedPatch!)
                        }
                        className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/20 transition"
                      >
                        {copiedPatch ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedPatch ? "Tersalin!" : "Salin Patch"}</span>
                      </button>
                    </div>
                    <pre className="overflow-x-auto rounded-lg bg-[#070709] p-3 text-[11px] font-mono text-emerald-400">
                      {selectedTicket.suggestedPatch}
                    </pre>
                  </div>
                )}

                {/* 3. Bintang's Architecture Review */}
                {selectedTicket.reviewNote && (
                  <div className="rounded-xl border border-indigo-500/25 bg-indigo-950/20 p-3.5">
                    <p className="text-xs font-bold text-indigo-300 mb-1">
                      🛡️ Review Note — Bintang Aulia (Lead IT & System Architect):
                    </p>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {selectedTicket.reviewNote}
                    </p>
                  </div>
                )}
              </div>

              {/* Modal Footer: Status Transition Buttons */}
              <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-400">Status: </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-xs font-bold text-white">
                    {selectedTicket.status}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {selectedTicket.status !== "RESOLVED" ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateTicketStatus(selectedTicket.id, "RESOLVED")
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 shadow-md"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Tandai Selesai (RESOLVED)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateTicketStatus(selectedTicket.id, "IN_REVIEW")
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
                    >
                      Buka Kembali Tiket
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: CREATE MANUAL TICKET */}
      <AnimatePresence>
        {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#111114] p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400">
                    <Plus className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    Buat Tiket Perbaikan IT Baru
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="text-zinc-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateTicketSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-zinc-300">
                    Judul Masalah / Tiket
                  </label>
                  <input
                    type="text"
                    value={ticketTitle}
                    onChange={(e) => setTicketTitle(e.target.value)}
                    placeholder="Contoh: Optimasi Latensi Upload Video Supabase Storage"
                    className="mt-1 w-full rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-zinc-300">
                      Tipe Tiket
                    </label>
                    <select
                      value={ticketType}
                      onChange={(e) =>
                        setTicketType(e.target.value as "BUG" | "FEATURE")
                      }
                      className="mt-1 w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white"
                    >
                      <option value="BUG">BUG (Perbaikan Masalah)</option>
                      <option value="FEATURE">FEATURE (Fitur Baru)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-zinc-300">
                      Kategori Sistem
                    </label>
                    <select
                      value={ticketCategory}
                      onChange={(e) =>
                        setTicketCategory(
                          e.target.value as
                            | "FRONTEND"
                            | "BACKEND"
                            | "ARCHITECTURE"
                            | "QA"
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white"
                    >
                      <option value="BACKEND">Backend & API (Faiz)</option>
                      <option value="FRONTEND">Frontend & UI/UX (Fikri)</option>
                      <option value="ARCHITECTURE">Arsitektur Sistem (Bintang)</option>
                      <option value="QA">QA & Pengujian (Hana)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-300">
                    Deskripsi Detail & Reproduksi
                  </label>
                  <textarea
                    rows={4}
                    value={ticketDescription}
                    onChange={(e) => setTicketDescription(e.target.value)}
                    placeholder="Jelaskan pesan error, perilaku yang diharapkan, atau file yang terpengaruh... Tim IT AI akan langsung membuat analisa diagnosa & code patch!"
                    className="mt-1 w-full rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="rounded-xl border border-white/[0.08] px-4 py-2 text-xs font-semibold text-zinc-400 hover:bg-white/[0.04]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={creatingTicket}
                    className="rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50"
                  >
                    {creatingTicket ? "Membuat & Mendiagnosa..." : "Buat Tiket"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
