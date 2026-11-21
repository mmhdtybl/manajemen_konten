"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Activity,
  Filter,
  Clock,
  Sparkles,
  Film,
  Send,
  Wrench,
  CheckCircle2,
  ExternalLink,
  Users,
} from "lucide-react";

interface AiEmployee {
  id: string;
  name: string;
  nickname: string;
  role: string;
  department: "CONTENT" | "MARKETING" | "IT";
  avatarUrl: string;
}

interface ActivityItem {
  id: string;
  employeeId: string;
  actionType:
    | "BRIEF_CREATED"
    | "CONTENT_GENERATED"
    | "VIDEO_SCHEDULED"
    | "MEETING_NOTE"
    | "BUG_DIAGNOSED"
    | "SYSTEM_CHECK"
    | "CLOCK_IN"
    | "CLOCK_OUT";
  title: string;
  description: string;
  status: "IN_PROGRESS" | "COMPLETED" | "FAILED";
  relatedEntityId: string | null;
  durationMs: number | null;
  createdAt: string;
  employee?: AiEmployee | null;
}

const ACTION_ICONS = {
  BRIEF_CREATED: Sparkles,
  CONTENT_GENERATED: Film,
  VIDEO_SCHEDULED: Send,
  MEETING_NOTE: Users,
  BUG_DIAGNOSED: Wrench,
  SYSTEM_CHECK: CheckCircle2,
  CLOCK_IN: Clock,
  CLOCK_OUT: Clock,
};

export default function ActivityLogPage() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [employees, setEmployees] = useState<AiEmployee[]>([]);

  // Filters
  const [filterEmp, setFilterEmp] = useState("ALL");
  const [filterDept, setFilterDept] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterRange, setFilterRange] = useState("ALL");

  const fetchActivities = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterEmp !== "ALL") params.set("employeeId", filterEmp);
      if (filterDept !== "ALL") params.set("department", filterDept);
      if (filterStatus !== "ALL") params.set("status", filterStatus);
      if (filterRange !== "ALL") params.set("range", filterRange);

      const res = await fetch(`/api/activity?${params.toString()}`);
      const data = await res.json();
      setActivities(data.activities || []);
      setEmployees(data.employees || []);
    } catch {
      toast.error("Gagal memuat timeline aktivitas AI");
    }
  }, [filterEmp, filterDept, filterStatus, filterRange]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#111113] via-[#16141F] to-[#111113] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white">
                AI Employee Activity Timeline
              </h1>
              <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-300 ring-1 ring-indigo-500/30">
                Live Chronological Monitor
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Audit real-time setiap aksi karyawan AI: jam masuk/pulang, siklus
              Cron 6 jam, publish Repliz, diskusi rapat & patch IT
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchActivities()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-black/40 px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/[0.06]"
        >
          <Clock className="h-3.5 w-3.5 text-indigo-400" />
          <span>Segarkan Log</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#0E0E11] p-4 shadow-xl">
        <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-300">
          <Filter className="h-4 w-4 text-indigo-400" />
          <span>Filter:</span>
        </div>

        {/* Filter Karyawan */}
        <select
          value={filterEmp}
          onChange={(e) => setFilterEmp(e.target.value)}
          className="rounded-xl border border-white/[0.1] bg-black/40 px-3 py-1.5 text-xs text-white"
        >
          <option value="ALL">Semua Karyawan AI (9)</option>
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.name} ({emp.nickname})
            </option>
          ))}
        </select>

        {/* Filter Departemen */}
        <select
          value={filterDept}
          onChange={(e) => setFilterDept(e.target.value)}
          className="rounded-xl border border-white/[0.1] bg-black/40 px-3 py-1.5 text-xs text-white"
        >
          <option value="ALL">Semua Departemen</option>
          <option value="CONTENT">Content & Creative (Bela, Apta)</option>
          <option value="MARKETING">
            Marketing & Strategy (Ibul, Qowiy, Angga)
          </option>
          <option value="IT">IT Server Room (Bintang, Fikri, Faiz, Hana)</option>
        </select>

        {/* Filter Status */}
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-xl border border-white/[0.1] bg-black/40 px-3 py-1.5 text-xs text-white"
        >
          <option value="ALL">Semua Status</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="FAILED">FAILED</option>
        </select>

        {/* Filter Time Range */}
        <select
          value={filterRange}
          onChange={(e) => setFilterRange(e.target.value)}
          className="rounded-xl border border-white/[0.1] bg-black/40 px-3 py-1.5 text-xs text-white"
        >
          <option value="ALL">Semua Waktu</option>
          <option value="TODAY">24 Jam Terakhir</option>
          <option value="7DAYS">7 Hari Terakhir</option>
        </select>

        <span className="ml-auto text-xs text-zinc-500 font-medium">
          Menampilkan <b>{activities.length}</b> rekaman aktivitas
        </span>
      </div>

      {/* Chronological Timeline List */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E11] p-6 shadow-xl">
        <div className="relative space-y-6 before:absolute before:inset-0 before:left-5 before:h-full before:w-0.5 before:bg-white/[0.08]">
          {activities.map((act) => {
            const Icon = ACTION_ICONS[act.actionType] || Activity;
            const targetLink =
              act.relatedEntityId ||
              (act.actionType === "BRIEF_CREATED"
                ? "/briefs"
                : act.actionType === "CONTENT_GENERATED" ||
                  act.actionType === "VIDEO_SCHEDULED"
                ? "/storage"
                : act.actionType === "BUG_DIAGNOSED" ||
                  act.actionType === "SYSTEM_CHECK"
                ? "/office/it-desk"
                : act.actionType === "MEETING_NOTE"
                ? "/office/meeting"
                : "/office");

            return (
              <div
                key={act.id}
                className="relative flex items-start gap-4 pl-2"
              >
                {/* Timeline Node Badge */}
                <div className="z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#181820] text-indigo-400 ring-2 ring-indigo-500/30 shadow-md">
                  <Icon className="h-3.5 w-3.5" />
                </div>

                {/* Content Box */}
                <div className="flex-1 rounded-2xl border border-white/[0.06] bg-black/30 p-4 transition hover:border-indigo-500/30 hover:bg-white/[0.02]">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={
                          act.employee?.avatarUrl ||
                          "https://api.dicebear.com/9.x/notionists/svg?seed=Staff"
                        }
                        alt={act.employee?.nickname || "AI"}
                        className="h-6 w-6 rounded-full bg-zinc-800 object-cover"
                      />
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="truncate text-xs font-bold text-white">
                          {act.employee?.name || "Karyawan AI"} (
                          {act.employee?.nickname || "AI"})
                        </span>
                        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                          {act.actionType.replace(/_/g, " ")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                      <span className="tabular-nums">
                        {new Date(act.createdAt).toLocaleTimeString("id-ID", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        WIB
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          act.status === "COMPLETED"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : act.status === "IN_PROGRESS"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {act.status}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-2 text-sm font-semibold text-zinc-100">
                    {act.title}
                  </h3>

                  <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                    {act.description}
                  </p>

                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.04] pt-2 text-xs">
                    <span className="text-[11px] text-zinc-500">
                      Durasi eksekusi: {act.durationMs || 1200} ms
                    </span>

                    <Link
                      href={targetLink}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-400 hover:text-indigo-300 hover:underline"
                    >
                      <span>Lihat Hasil</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
