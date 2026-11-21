"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Building2,
  MapPin,
  Clock,
  Car,
  Bike,
  Footprints,
  Send,
  MessageSquare,
  Zap,
  ArrowRight,
  Code2,
  Activity,
  ChevronRight,
  X,
  Sliders,
} from "lucide-react";

interface AiEmployee {
  id: string;
  name: string;
  nickname: string;
  role: string;
  department: "CONTENT" | "MARKETING" | "IT";
  avatarUrl: string;
  systemPrompt: string;
  status: "IDLE" | "WORKING" | "DEBUGGING" | "IN_MEETING" | "OFF_DUTY";
  currentTask: string | null;
  deskPosition: {
    x: number;
    y: number;
    room: "CREATIVE_STUDIO" | "MARKETING_HUB" | "IT_SERVER_ROOM" | "MEETING_ROOM";
  };
  shiftStartHour: number;
  shiftEndHour: number;
  locationStatus:
    | "AT_HOME"
    | "COMMUTING_TO_OFFICE"
    | "AT_OFFICE"
    | "COMMUTING_HOME";
  homeLocation: {
    label: string;
    x: number;
    y: number;
    distanceKm: number;
  };
  vehicle: "MOTORCYCLE" | "CAR" | "BICYCLE" | "WALK";
  isActive: boolean;
  overtimeActive?: boolean;
  shift: {
    wibHour: number;
    wibMinute: number;
    wibTimeFormatted: string;
    locationStatus:
      | "AT_HOME"
      | "COMMUTING_TO_OFFICE"
      | "AT_OFFICE"
      | "COMMUTING_HOME";
    effectiveStatus:
      | "IDLE"
      | "WORKING"
      | "DEBUGGING"
      | "IN_MEETING"
      | "OFF_DUTY";
    commuteProgress: number;
    etaMinutes: number;
    currentMapPoint: { x: number; y: number };
    statusLabel: string;
    isOvertime: boolean;
  };
}

interface RecentActivity {
  id: string;
  employeeId: string;
  actionType: string;
  title: string;
  description: string;
  status: "IN_PROGRESS" | "COMPLETED" | "FAILED";
  createdAt: string;
  employee?: {
    id: string;
    name: string;
    nickname: string;
    role: string;
    department: string;
    avatarUrl: string;
  } | null;
}

const VEHICLE_ICONS = {
  MOTORCYCLE: Bike,
  CAR: Car,
  BICYCLE: Bike,
  WALK: Footprints,
};

export default function VirtualOfficePage() {
  const [activeTab, setActiveTab] = useState<"INDOOR" | "CITY_MAP">("INDOOR");
  const [employees, setEmployees] = useState<AiEmployee[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [selectedEmp, setSelectedEmp] = useState<AiEmployee | null>(null);

  // Time Simulator Controls
  const [isSimulating, setIsSimulating] = useState(false);
  const [simMinutes, setSimMinutes] = useState(14 * 60); // 14:00 default
  const [liveWibClock, setLiveWibClock] = useState("14:00 WIB");

  // Chat 1-on-1 state
  const [chatMessages, setChatMessages] = useState<
    Array<{ id: string; senderType: "CEO" | "AI_EMPLOYEE"; content: string; createdAt: string }>
  >([]);
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);

  // Edit employee form state
  const [editName, setEditName] = useState("");
  const [editPrompt, setEditPrompt] = useState("");
  const [editEndHour, setEditEndHour] = useState(20);
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchOfficeStatus = useCallback(async () => {
    try {
      let url = "/api/office/status";
      if (isSimulating) {
        const hour = Math.floor(simMinutes / 60);
        const minute = simMinutes % 60;
        url += `?simHour=${hour}&simMinute=${minute}`;
      }
      const res = await fetch(url);
      const data = await res.json();
      setEmployees(data.employees || []);
      setRecentActivities(data.recentActivities || []);
      if (data.liveWib?.formatted) {
        setLiveWibClock(data.liveWib.formatted);
      }
    } catch {
      toast.error("Gagal memuat status Virtual Office");
    }
  }, [isSimulating, simMinutes]);

  useEffect(() => {
    fetchOfficeStatus();
  }, [fetchOfficeStatus]);

  useEffect(() => {
    if (!isSimulating) {
      const timer = setInterval(fetchOfficeStatus, 8000);
      return () => clearInterval(timer);
    }
  }, [isSimulating, fetchOfficeStatus]);

  async function openEmployeeDrawer(emp: AiEmployee) {
    setSelectedEmp(emp);
    setEditName(emp.name);
    setEditPrompt(emp.systemPrompt);
    setEditEndHour(emp.shiftEndHour);
    try {
      const res = await fetch(`/api/ai-team/chat?employeeId=${emp.id}`);
      const data = await res.json();
      setChatMessages(data.messages || []);
    } catch {
      setChatMessages([]);
    }
  }

  async function handleSendDirectChat(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEmp || !chatInput.trim()) return;

    const content = chatInput.trim();
    setChatInput("");
    setSendingChat(true);

    const optimisticCeo = {
      id: `temp_${Date.now()}`,
      senderType: "CEO" as const,
      content,
      createdAt: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, optimisticCeo]);

    try {
      const res = await fetch("/api/ai-team/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: selectedEmp.id,
          content,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim chat");

      if (data.aiMessage) {
        setChatMessages((prev) => [
          ...prev.filter((m) => m.id !== optimisticCeo.id),
          data.ceoMessage,
          data.aiMessage,
        ]);
      }
      fetchOfficeStatus();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengirim pesan chat"
      );
    } finally {
      setSendingChat(false);
    }
  }

  async function handleSaveEmployeeSettings() {
    if (!selectedEmp) return;
    setSavingEdit(true);
    try {
      const res = await fetch("/api/office/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedEmp.id,
          name: editName,
          systemPrompt: editPrompt,
          shiftEndHour: editEndHour,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan");
      toast.success(`Profil ${selectedEmp.nickname} berhasil diperbarui!`);
      setSelectedEmp(data.employee);
      fetchOfficeStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleOvertime(emp: AiEmployee) {
    const nextOvertime = !emp.overtimeActive;
    try {
      const res = await fetch("/api/office/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: emp.id,
          overtimeActive: nextOvertime,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Gagal mengubah status lembur");
      toast.success(
        nextOvertime
          ? `${emp.nickname} dipanggil lembur (WFH responsif)!`
          : `Lembur ${emp.nickname} dinonaktifkan.`
      );
      setSelectedEmp(data.employee);
      fetchOfficeStatus();
    } catch {
      toast.error("Gagal memanggil lembur");
    }
  }

  async function handleToggleAllOvertime(enable: boolean) {
    try {
      const res = await fetch("/api/office/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "ALL",
          toggleOvertimeAll: enable,
        }),
      });
      if (!res.ok) throw new Error("Gagal memanggil lembur seluruh tim");
      toast.success(
        enable
          ? "Seluruh 9 Karyawan AI aktif lembur (WFH) untuk CEO!"
          : "Mode lembur seluruh tim telah selesai."
      );
      fetchOfficeStatus();
    } catch {
      toast.error("Gagal memperbarui status lembur tim");
    }
  }

  const roomGroups = useMemo(() => {
    return {
      MARKETING_HUB: employees.filter(
        (e) => e.deskPosition.room === "MARKETING_HUB"
      ),
      CREATIVE_STUDIO: employees.filter(
        (e) => e.deskPosition.room === "CREATIVE_STUDIO"
      ),
      IT_SERVER_ROOM: employees.filter(
        (e) => e.deskPosition.room === "IT_SERVER_ROOM"
      ),
    };
  }, [employees]);

  return (
    <div className="space-y-6">
      {/* Header Banner & Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#111113] via-[#141419] to-[#111113] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Nexora Studio Virtual Office & Headquarters
                </h1>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
                  CEO Suite
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Pusat operasional 9 karyawan AI • Shift 12:00–20:00/21:00 WIB •
                Live Commute & Overtime WFH
              </p>
            </div>
          </div>
        </div>

        {/* Tab Switcher & Quick Overtime Call */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-xl border border-white/[0.08] bg-black/40 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("INDOOR")}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "INDOOR"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Denah Kantor (Indoor)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("CITY_MAP")}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "CITY_MAP"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Live City Map Tracker</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleToggleAllOvertime(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Panggil Lembur Semua</span>
          </button>
        </div>
      </div>

      {/* Main Content Layout (Left Visuals + Right Mini Activity Widget) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <div className="xl:col-span-3">
          {activeTab === "INDOOR" ? (
            /* TAB 1: DENAH KANTOR INDOOR (2D INTERACTIVE) */
            <div className="space-y-6">
              {/* Virtual Floor Plan Cards */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E11] p-5 shadow-xl">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <h2 className="text-sm font-bold text-zinc-200 uppercase tracking-wider">
                      Floor Map: Head Office (Lantai 12 SCBD Tower)
                    </h2>
                  </div>
                  <span className="text-xs text-zinc-400">
                    Klik karyawan untuk Chat 1-on-1, Edit Tugas & Overtime
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {/* ZONE 1: MARKETING HUB */}
                  <div className="flex flex-col rounded-xl border border-indigo-500/25 bg-gradient-to-b from-indigo-950/20 to-black/30 p-4">
                    <div className="mb-3 flex items-center justify-between border-b border-indigo-500/20 pb-2">
                      <span className="text-xs font-bold text-indigo-300">
                        MARKETING & STRATEGY HUB
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        Ibul, Qowiy, Angga
                      </span>
                    </div>
                    <div className="space-y-3">
                      {roomGroups.MARKETING_HUB.map((emp) => (
                        <EmployeeDeskCard
                          key={emp.id}
                          emp={emp}
                          onSelect={() => openEmployeeDrawer(emp)}
                        />
                      ))}
                    </div>
                  </div>

                  {/* ZONE 2: CREATIVE STUDIO */}
                  <div className="flex flex-col rounded-xl border border-pink-500/25 bg-gradient-to-b from-pink-950/20 to-black/30 p-4">
                    <div className="mb-3 flex items-center justify-between border-b border-pink-500/20 pb-2">
                      <span className="text-xs font-bold text-pink-300">
                        CREATIVE 9:16 STUDIO
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        Bela, Apta
                      </span>
                    </div>
                    <div className="space-y-3">
                      {roomGroups.CREATIVE_STUDIO.map((emp) => (
                        <EmployeeDeskCard
                          key={emp.id}
                          emp={emp}
                          onSelect={() => openEmployeeDrawer(emp)}
                        />
                      ))}
                    </div>
                  </div>

                  {/* ZONE 3: IT SERVER ROOM */}
                  <div className="flex flex-col rounded-xl border border-cyan-500/25 bg-gradient-to-b from-cyan-950/20 to-black/30 p-4">
                    <div className="mb-3 flex items-center justify-between border-b border-cyan-500/20 pb-2">
                      <div className="flex items-center gap-1.5">
                        <Code2 className="h-3.5 w-3.5 text-cyan-400" />
                        <span className="text-xs font-bold text-cyan-300">
                          IT SERVER ROOM (4 STAF)
                        </span>
                      </div>
                      <Link
                        href="/office/it-desk"
                        className="text-[10px] font-semibold text-cyan-400 hover:underline"
                      >
                        Buka Desk →
                      </Link>
                    </div>
                    <div className="space-y-3">
                      {roomGroups.IT_SERVER_ROOM.map((emp) => (
                        <EmployeeDeskCard
                          key={emp.id}
                          emp={emp}
                          onSelect={() => openEmployeeDrawer(emp)}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Meeting Room Gateway */}
                <div className="mt-4 flex flex-col items-center justify-between rounded-xl border border-violet-500/25 bg-gradient-to-r from-violet-950/20 via-black/40 to-violet-950/20 p-4 sm:flex-row">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 text-violet-400 ring-1 ring-violet-500/30">
                      <MessageSquare className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-violet-200">
                        Executive AI Meeting Room
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        Ruang diskusi multi-agen interaktif dengan dukungan
                        @Mention & pembuatan tiket/brief langsung.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/office/meeting"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-violet-500/20 transition hover:from-violet-500 hover:to-indigo-500 sm:mt-0"
                  >
                    <span>Masuk Ruang Diskusi</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            /* TAB 2: LIVE CITY MAP TRACKER PULANG/BERANGKAT */
            <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B0B0E] p-5 shadow-xl">
              {/* Map Header & Time Simulator Bar */}
              <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-black/50 p-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-indigo-400" />
                    <span className="text-sm font-bold text-white">
                      Live City Commute Tracker (Peta Pulang & Berangkat)
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Animasi pergerakan real-time 9 karyawan dari rumah menuju HQ
                    (11:30–12:00) dan pulang (20:00/21:00)
                  </p>
                </div>

                {/* Time Simulator Controller */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSimulating((s) => !s)}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      isSimulating
                        ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40"
                        : "bg-white/[0.06] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <Sliders className="h-3 w-3" />
                    <span>
                      {isSimulating ? "Simulasi Aktif" : "Live WIB"}
                    </span>
                  </button>

                  {isSimulating ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={1439}
                        value={simMinutes}
                        onChange={(e) => setSimMinutes(Number(e.target.value))}
                        className="h-1.5 w-28 accent-indigo-500 cursor-pointer"
                      />
                      <span className="font-mono text-xs font-bold text-indigo-300">
                        {String(Math.floor(simMinutes / 60)).padStart(2, "0")}:
                        {String(simMinutes % 60).padStart(2, "0")} WIB
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-400 ring-1 ring-emerald-500/25">
                      <Clock className="h-3 w-3" />
                      <span>{liveWibClock}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Preset Buttons for Simulator */}
              {isSimulating && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-zinc-500 font-medium">Quick Preset:</span>
                  <button
                    type="button"
                    onClick={() => setSimMinutes(11 * 60 + 45)}
                    className="rounded bg-white/[0.06] px-2 py-0.5 text-zinc-300 hover:bg-white/[0.12]"
                  >
                    11:45 (Berangkat)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimMinutes(14 * 60)}
                    className="rounded bg-white/[0.06] px-2 py-0.5 text-zinc-300 hover:bg-white/[0.12]"
                  >
                    14:00 (Jam Kerja di Kantor)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimMinutes(20 * 60 + 10)}
                    className="rounded bg-white/[0.06] px-2 py-0.5 text-zinc-300 hover:bg-white/[0.12]"
                  >
                    20:10 (Sebagian Sedang Pulang)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimMinutes(22 * 60)}
                    className="rounded bg-white/[0.06] px-2 py-0.5 text-zinc-300 hover:bg-white/[0.12]"
                  >
                    22:00 (Semua di Rumah)
                  </button>
                </div>
              )}

              {/* Peta 2D Dark Vector Grid (SVG Canvas) */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/[0.1] bg-[#070709] p-2">
                {/* Background City Road Grid SVG */}
                <svg className="absolute inset-0 h-full w-full opacity-35" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <pattern id="cityGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.8" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#cityGrid)" />

                  {/* Arteri Road Lines connecting to HQ (50%, 50%) */}
                  {employees.map((emp) => (
                    <line
                      key={`road_${emp.id}`}
                      x1={`${emp.homeLocation.x}%`}
                      y1={`${emp.homeLocation.y}%`}
                      x2="50%"
                      y2="50%"
                      stroke={
                        emp.shift.locationStatus.includes("COMMUTING")
                          ? "rgba(99, 102, 241, 0.45)"
                          : "rgba(255, 255, 255, 0.08)"
                      }
                      strokeWidth={emp.shift.locationStatus.includes("COMMUTING") ? "2" : "1"}
                      strokeDasharray={emp.shift.locationStatus.includes("COMMUTING") ? "4 4" : undefined}
                    />
                  ))}
                </svg>

                {/* HQ Center Point */}
                <div
                  className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: "50%", top: "50%" }}
                >
                  <div className="relative flex flex-col items-center">
                    <span className="absolute -inset-2 rounded-full bg-indigo-500/20 animate-ping" />
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xl shadow-indigo-500/50 ring-2 ring-indigo-400">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <span className="mt-1 rounded-md bg-black/80 px-2 py-0.5 text-[10px] font-bold text-indigo-300 backdrop-blur-sm border border-indigo-500/30 whitespace-nowrap">
                      Nexora HQ (SCBD)
                    </span>
                  </div>
                </div>

                {/* 9 Employee Home Points */}
                {employees.map((emp) => (
                  <div
                    key={`home_${emp.id}`}
                    className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${emp.homeLocation.x}%`,
                      top: `${emp.homeLocation.y}%`,
                    }}
                  >
                    <div className="flex flex-col items-center">
                      <div className="h-3 w-3 rounded-full border border-white/40 bg-zinc-700" />
                      <span className="mt-0.5 text-[9px] text-zinc-500 whitespace-nowrap font-medium">
                        {emp.homeLocation.label.split(" ")[0]}
                      </span>
                    </div>
                  </div>
                ))}

                {/* Dynamic Employee Avatars & Vehicle Icons */}
                {employees.map((emp) => {
                  const VehicleIcon = VEHICLE_ICONS[emp.vehicle] || Car;
                  const isCommuting = emp.shift.locationStatus.includes("COMMUTING");

                  return (
                    <motion.div
                      key={`emp_map_${emp.id}`}
                      layout
                      transition={{ type: "spring", damping: 25, stiffness: 120 }}
                      className="absolute z-30 -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                      style={{
                        left: `${emp.shift.currentMapPoint.x}%`,
                        top: `${emp.shift.currentMapPoint.y}%`,
                      }}
                      onClick={() => openEmployeeDrawer(emp)}
                    >
                      <div className="group relative flex flex-col items-center">
                        <div
                          className={`relative flex items-center justify-center rounded-full p-0.5 ring-2 shadow-lg transition ${
                            isCommuting
                              ? "ring-indigo-400 bg-indigo-950 scale-110"
                              : emp.shift.locationStatus === "AT_OFFICE"
                              ? "ring-emerald-500 bg-emerald-950"
                              : "ring-zinc-600 bg-zinc-900 opacity-60"
                          }`}
                        >
                          <img
                            src={emp.avatarUrl}
                            alt={emp.nickname}
                            className="h-7 w-7 rounded-full bg-zinc-800 object-cover"
                          />
                          {isCommuting && (
                            <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm ring-1 ring-white">
                              <VehicleIcon className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </div>

                        {/* Hover Tooltip / Status Badge */}
                        <div className="mt-1 rounded-md bg-black/90 px-1.5 py-0.5 text-[9px] font-semibold text-white border border-white/10 whitespace-nowrap shadow-md">
                          <span>{emp.nickname}</span>
                          {isCommuting && (
                            <span className="ml-1 text-indigo-400">
                              ({emp.shift.commuteProgress}%)
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Commute Status Cards Grid */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {employees.map((emp) => (
                  <div
                    key={`tracker_card_${emp.id}`}
                    onClick={() => openEmployeeDrawer(emp)}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.06] bg-black/30 p-2.5 transition hover:border-indigo-500/40 hover:bg-white/[0.02]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={emp.avatarUrl}
                        alt={emp.nickname}
                        className="h-8 w-8 rounded-full bg-zinc-800"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-zinc-200">
                          {emp.name} ({emp.nickname})
                        </p>
                        <p className="truncate text-[10px] text-zinc-400">
                          {emp.shift.statusLabel}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-zinc-600 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: MINI WIDGET "RECENT TEAM ACTIVITY" */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E11] p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-white/[0.08] pb-2">
              <div className="flex items-center gap-1.5">
                <Activity className="h-4 w-4 text-indigo-400" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Recent Team Activity
                </h3>
              </div>
              <Link
                href="/office/activity"
                className="text-[11px] font-semibold text-indigo-400 hover:underline"
              >
                Lihat Semua →
              </Link>
            </div>

            <div className="space-y-3">
              {recentActivities.slice(0, 5).map((act) => (
                <div
                  key={act.id}
                  className="rounded-xl border border-white/[0.05] bg-black/20 p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <img
                      src={
                        act.employee?.avatarUrl ||
                        "https://api.dicebear.com/9.x/notionists/svg?seed=Staff"
                      }
                      alt={act.employee?.nickname || "AI"}
                      className="h-6 w-6 rounded-full bg-zinc-800"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-zinc-200">
                        {act.employee?.nickname || "AI Staff"}
                      </p>
                      <p className="text-[10px] text-zinc-500">
                        {act.actionType.replace(/_/g, " ")}
                      </p>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-300 font-medium">
                    {act.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-400">
                    {act.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SLIDE-OVER DRAWER (Chat 1-on-1 + Edit Profil Karyawan) */}
      <AnimatePresence>
        {selectedEmp && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="flex h-full w-full max-w-md flex-col border-l border-white/[0.1] bg-[#0D0D10] shadow-2xl"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
                <div className="flex items-center gap-3">
                  <img
                    src={selectedEmp.avatarUrl}
                    alt={selectedEmp.name}
                    className="h-10 w-10 rounded-full bg-zinc-800 ring-2 ring-indigo-500/40"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {selectedEmp.name} ({selectedEmp.nickname})
                    </h3>
                    <p className="text-xs text-indigo-400">{selectedEmp.role}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEmp(null)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Status & Overtime Action Banner */}
              <div className="flex items-center justify-between border-b border-white/[0.06] bg-black/30 px-5 py-2.5 text-xs">
                <div>
                  <span className="text-zinc-400 font-medium">Status: </span>
                  <span className="font-semibold text-zinc-200">
                    {selectedEmp.shift.statusLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleOvertime(selectedEmp)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    selectedEmp.overtimeActive
                      ? "bg-amber-500 text-black"
                      : "bg-white/[0.08] text-zinc-300 hover:bg-white/[0.15]"
                  }`}
                >
                  {selectedEmp.overtimeActive ? "Lembur Aktif" : "Panggil Lembur"}
                </button>
              </div>

              {/* Chat 1-on-1 Message Area */}
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-zinc-400">
                  💡 Diskusikan arahan langsung secara pribadi. Balasan dibuat
                  oleh Gemini AI sesuai karakter dan peran {selectedEmp.nickname}.
                </div>

                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.senderType === "CEO" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        msg.senderType === "CEO"
                          ? "bg-indigo-600 text-white rounded-br-none"
                          : "bg-zinc-800 text-zinc-200 rounded-bl-none border border-white/[0.06]"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))}
              </div>

              {/* Chat Input */}
              <form
                onSubmit={handleSendDirectChat}
                className="border-t border-white/[0.08] bg-black/40 p-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={`Tulis arahan untuk ${selectedEmp.nickname}...`}
                    className="flex-1 rounded-xl border border-white/[0.1] bg-[#141418] px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !chatInput.trim()}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>

              {/* Quick Settings Accordion (Edit Profil Karyawan) */}
              <details className="border-t border-white/[0.08] bg-[#111114] p-4">
                <summary className="cursor-pointer text-xs font-bold text-zinc-300">
                  ⚙️ Pengaturan Profil & System Prompt Karyawan
                </summary>
                <div className="mt-3 space-y-3">
                  <div>
                    <label className="text-[11px] font-medium text-zinc-400">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-black/40 px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-zinc-400">
                      Jam Pulang Shift (WIB)
                    </label>
                    <select
                      value={editEndHour}
                      onChange={(e) => setEditEndHour(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-black/40 px-3 py-1.5 text-xs text-white"
                    >
                      <option value={20}>20:00 WIB (Shift 8 Jam)</option>
                      <option value={21}>21:00 WIB (Shift 9 Jam)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-zinc-400">
                      System Prompt AI
                    </label>
                    <textarea
                      rows={4}
                      value={editPrompt}
                      onChange={(e) => setEditPrompt(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/[0.1] bg-black/40 px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveEmployeeSettings}
                    disabled={savingEdit}
                    className="w-full rounded-lg bg-indigo-600 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                  </button>
                </div>
              </details>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EmployeeDeskCard({
  emp,
  onSelect,
}: {
  emp: AiEmployee;
  onSelect: () => void;
}) {
  const isOffDuty =
    emp.shift.locationStatus === "AT_HOME" ||
    emp.shift.locationStatus === "COMMUTING_HOME";

  return (
    <div
      onClick={onSelect}
      className={`group relative flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
        isOffDuty && !emp.overtimeActive
          ? "border-white/[0.04] bg-white/[0.01] opacity-60 hover:opacity-100"
          : "border-white/[0.08] bg-[#141418] hover:border-indigo-500/50 hover:bg-[#181820]"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative">
          <img
            src={emp.avatarUrl}
            alt={emp.nickname}
            className="h-10 w-10 rounded-xl bg-zinc-800 object-cover ring-1 ring-white/10"
          />
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#141418] ${
              emp.overtimeActive
                ? "bg-amber-400"
                : emp.shift.locationStatus === "AT_OFFICE"
                ? "bg-emerald-500"
                : emp.shift.locationStatus.includes("COMMUTING")
                ? "bg-indigo-400"
                : "bg-zinc-600"
            }`}
          />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-xs font-bold text-white">
              {emp.name} ({emp.nickname})
            </p>
          </div>
          <p className="truncate text-[11px] font-medium text-indigo-400">
            {emp.role}
          </p>
          <p className="mt-0.5 truncate text-[10px] text-zinc-400">
            {emp.shift.statusLabel}
          </p>
        </div>
      </div>

      <ChevronRight className="h-4 w-4 text-zinc-600 group-hover:text-indigo-400 transition shrink-0" />
    </div>
  );
}
