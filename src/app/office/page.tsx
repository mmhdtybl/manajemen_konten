"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Building2,
  MapPin,
  Clock,
  Send,
  Zap,
  Activity,
  ChevronRight,
  X,
  Sliders,
} from "lucide-react";
import { Office3DViewer } from "@/components/office-3d-viewer";
import { City3DScene } from "@/components/city-3d-scene";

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

const SHIRT: Record<string, string> = {
  Ibul: "#6366f1",
  Qowiy: "#8b5cf6",
  Bela: "#ec4899",
  Apta: "#f59e0b",
  Angga: "#10b981",
  Bintang: "#3b82f6",
  Fikri: "#06b6d4",
  Faiz: "#818cf8",
  Hana: "#f43f5e",
};

const CHAT_LINES = [
  "Gas, ini angle-nya dapet.",
  "Copy-nya udah saya kirim ya.",
  "Nunggu render dulu bentar.",
  "Prime time-nya malem ini.",
  "Bug-nya ketemu, gampang.",
  "Hook 3 detik harus kuat.",
  "Layout-nya saya rapikan.",
  "KPI hari ini aman.",
  "Mau ngopi dulu nggak?",
];

/** Figur orang kecil bergaya game, bukan ikon lingkaran. */
function PersonSprite({
  name,
  walking,
  seated = false,
  facing = 1,
  scale = 1,
}: {
  name: string;
  walking?: boolean;
  seated?: boolean;
  facing?: 1 | -1;
  scale?: number;
}) {
  const shirt = SHIRT[name] ?? "#94a3b8";
  return (
    <span
      className={`relative block ${seated ? "h-[28px] w-[26px]" : "h-[34px] w-[18px]"} origin-bottom ${walking ? "is-walking" : ""}`}
      style={{ transform: `scaleX(${facing}) scale(${scale})` }}
    >
      <span className={`absolute ${seated ? "left-2 top-0" : "left-1 top-0"} h-2.5 w-2.5 rounded-full bg-[#f3c7a5] shadow-[inset_-2px_-1px_0_rgba(0,0,0,0.15)]`} />
      <span className={`absolute ${seated ? "left-1 top-2.5 h-3 w-3" : "left-[3px] top-2.5 h-3 w-3"} rounded-t rounded-b-sm`} style={{ background: shirt }} />
      {seated ? (
        <>
          <span className="absolute left-0 top-[11px] h-[3px] w-2 origin-right rotate-[28deg] rounded-sm bg-[#e7b898]" />
          <span className="absolute right-0 top-[11px] h-[3px] w-2 origin-left rotate-[-28deg] rounded-sm bg-[#e7b898]" />
          <span className="absolute left-1 top-[14px] h-2 w-4 rounded-b-md bg-slate-700" />
          <span className="absolute left-[7px] top-[19px] h-1.5 w-2 origin-left rotate-[18deg] rounded-sm bg-slate-700" />
          <span className="absolute right-[5px] top-[19px] h-1.5 w-2 origin-right rotate-[-18deg] rounded-sm bg-slate-700" />
        </>
      ) : (
        <>
          <span className={`person-arm absolute left-0 top-3 h-[9px] w-[3px] origin-top rounded-sm bg-[#e7b898] ${walking ? "is-walking" : ""}`} />
          <span className="person-arm right absolute right-0 top-3 h-[9px] w-[3px] origin-top rounded-sm" style={{ background: shirt }} />
          <span className="person-leg left absolute left-1 top-[21px] h-3 w-[3px] origin-top rounded-sm bg-slate-700" />
          <span className="person-leg right absolute right-1 top-[21px] h-3 w-[3px] origin-top rounded-sm bg-slate-700" />
        </>
      )}
    </span>
  );
}

function Laptop({ facing }: { facing: 1 | -1 }) {
  return (
    <span className="absolute bottom-1.5 h-3.5 w-5" style={{ [facing === 1 ? "right" : "left"]: -2 }}>
      <span className="absolute bottom-0 h-1 w-full rounded-sm bg-zinc-500" />
      <span className="absolute bottom-1 left-0.5 h-2.5 w-4 origin-bottom -rotate-[18deg] rounded-sm border border-sky-300/70 bg-sky-950 shadow-[0_0_6px_rgba(125,211,252,0.45)]" />
    </span>
  );
}

function SpeechBubble({ text }: { text: string }) {
  return (
    <span className="absolute bottom-11 left-1/2 z-10 w-max max-w-[120px] -translate-x-1/2 rounded-lg bg-white px-1.5 py-0.5 text-[9px] font-semibold leading-tight text-zinc-900 shadow-lg">
      {text}
    </span>
  );
}

function House3D({ label }: { label: string }) {
  return (
    <div className="relative w-6" title={label}>
      <div className="h-2 bg-red-700 [clip-path:polygon(50%_0,100%_100%,0_100%)]" />
      <div className="flex h-4 items-end justify-evenly rounded-sm bg-slate-50 shadow-[4px_4px_0_rgba(15,23,42,0.3)]">
        <span className="h-1.5 w-1 bg-sky-300" />
        <span className="h-1.5 w-1 bg-sky-300" />
      </div>
    </div>
  );
}

function CarSprite({ goingHome }: { goingHome: boolean }) {
  return (
    <span className={`relative block h-4 w-7 ${goingHome ? "-scale-x-100" : ""}`}>
      <span className="absolute bottom-2 left-1.5 h-1.5 w-3.5 rounded-t bg-indigo-200" />
      <span className="absolute bottom-0.5 left-0 h-1.5 w-7 rounded-sm bg-indigo-600" />
      <span className="car-wheel absolute bottom-0 left-0.5 h-1.5 w-1.5 rounded-full bg-gray-900" />
      <span className="car-wheel absolute right-0.5 bottom-0 h-1.5 w-1.5 rounded-full bg-gray-900" />
    </span>
  );
}

/**
 * Denah kantor: orang jalan di koridor, ngobrol, ngopi, dan duduk di kolam.
 * Posisi dihitung dari jam supaya gerak tanpa state tambahan.
 */
function OfficeFloor({
  employees,
  onSelect,
}: {
  employees: AiEmployee[];
  onSelect: (emp: AiEmployee) => void;
}) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 14000);
    return () => window.clearInterval(id);
  }, []);

  const present = employees.filter((e) => e.isActive !== false);

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/[0.12] bg-[#07070a] p-3">
      <div
        className="relative h-[560px] w-full overflow-hidden rounded-lg border border-white/[0.08] bg-[#12141c]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      >
        <div className="pointer-events-none absolute inset-2 rounded-md border-[6px] border-[#2a2d3a]" />
        <div className="pointer-events-none absolute bottom-[188px] left-5 right-5 top-[168px] border-y-[5px] border-[#2a2d3a] bg-[#0c0e14]" />
        <span className="pointer-events-none absolute left-1/2 top-[46%] -translate-x-1/2 text-[10px] font-semibold uppercase tracking-[0.28em] text-zinc-600">
          Koridor
        </span>

        <FloorRoom className="absolute left-3 right-[67.2%] top-3 h-[158px]" accent="indigo" title="Marketing Hub" caption="meja kerja">
          <span className="absolute bottom-7 left-[18px] h-2 w-7 rounded-sm border border-white/15 bg-[#1c1e28]" />
          <span className="absolute bottom-7 left-[78px] h-2 w-7 rounded-sm border border-white/15 bg-[#1c1e28]" />
          <span className="absolute bottom-7 left-[138px] h-2 w-7 rounded-sm border border-white/15 bg-[#1c1e28]" />
        </FloorRoom>
        <FloorRoom className="absolute left-[34%] right-[34.2%] top-3 h-[158px]" accent="violet" title="Ruang Rapat" caption="proyektor">
          <Link href="/office/meeting" className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-lg border border-violet-400/30 bg-violet-500/15 px-2.5 py-1 text-[10px] font-semibold text-violet-200">
            Masuk rapat
          </Link>
        </FloorRoom>
        <div className="pointer-events-none absolute right-3 top-3 h-[158px] w-[31%] rounded-md border border-dashed border-amber-500/25 bg-amber-950/20 p-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300/80">Pantry</p>
          <div className="mt-3 h-7 w-20 rounded-sm border border-amber-500/30 bg-amber-500/15" />
          <p className="mt-1 text-[9px] text-zinc-500">Meja kopi</p>
        </div>
        <FloorRoom className="absolute bottom-3 left-3 h-[178px] w-[42%]" accent="pink" title="Creative Studio" caption="softbox">
          <span className="absolute bottom-3 left-3 h-12 w-8 rounded-sm border border-pink-400/30 bg-pink-500/10" />
        </FloorRoom>

        <div className="pointer-events-none absolute bottom-3 left-[44%] h-[178px] w-[22%] overflow-hidden rounded-md border border-sky-400/30 bg-sky-950/40 p-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-200">Kolam Renang</p>
          <div className="pool-water absolute inset-x-3 bottom-3 top-8 rounded-md bg-sky-400/40" />
          <span className="absolute bottom-2.5 left-2 h-2 w-6 rounded-t bg-rose-400 shadow-[0_3px_0_#9f1239]" />
          <span className="absolute right-2 bottom-2.5 h-2 w-6 rounded-t bg-rose-400 shadow-[0_3px_0_#9f1239]" />
        </div>

        <FloorRoom className="absolute bottom-3 right-3 h-[178px] w-[31%]" accent="cyan" title="IT Server Room" caption="rak server">
          <Link href="/office/it-desk" className="absolute right-2 top-6 text-[10px] font-semibold text-cyan-300 hover:underline">
            Buka desk
          </Link>
          <span className="absolute bottom-3 left-2 h-8 w-4 rounded-sm border border-cyan-400/40 bg-cyan-500/20" />
        </FloorRoom>

        {present.map((emp, index) => {
          const spot =
            emp.shift.locationStatus === "AT_OFFICE"
              ? officeSpot(emp, index, tick)
              : deskSpot(emp);
          const partner = present[(index + 1) % Math.max(present.length, 1)];
          const chatting = spot.pose === "chat" && Boolean(partner) && index % 2 === 0;
          return (
            <button
              key={emp.id}
              type="button"
              title={`${emp.nickname} — ${spot.label}`}
              onClick={() => onSelect(emp)}
              className="absolute z-30 flex w-12 -translate-x-1/2 -translate-y-full flex-col items-center bg-transparent transition-all duration-[6000ms] ease-linear"
              style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
            >
              {chatting && <SpeechBubble text={CHAT_LINES[(index + tick) % CHAT_LINES.length]} />}
              {spot.pose === "desk" && <Laptop facing={spot.face} />}
              <PersonSprite name={emp.nickname} walking={spot.pose === "walk"} seated={spot.pose === "desk"} facing={spot.face} />
              <span className="mt-px whitespace-nowrap rounded bg-black/75 px-1 text-[9px] font-bold text-white">{emp.nickname}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

type Pose = "desk" | "walk" | "coffee" | "pool" | "chat" | "lounge";

const DESK_SPOT: Record<string, { x: number; y: number }> = {
  Ibul: { x: 8, y: 20 },
  Qowiy: { x: 16, y: 20 },
  Angga: { x: 24, y: 20 },
  Bela: { x: 12, y: 80 },
  Apta: { x: 24, y: 80 },
  Bintang: { x: 74, y: 82 },
  Fikri: { x: 80, y: 82 },
  Faiz: { x: 86, y: 82 },
  Hana: { x: 92, y: 82 },
};

/** Meja tetap tiap orang, dipakai saat di luar jam jalan-jalan. */
function deskSpot(emp: AiEmployee): {
  x: number;
  y: number;
  pose: Pose;
  face: 1 | -1;
  label: string;
} {
  const spot = DESK_SPOT[emp.nickname] ?? { x: 46, y: 16 };
  return { ...spot, pose: "desk", face: 1, label: emp.shift.statusLabel };
}

function officeSpot(emp: AiEmployee, index: number, tick: number): {
  x: number;
  y: number;
  pose: Pose;
  face: 1 | -1;
  label: string;
} {
  // 6 dari 8 giliran tetap di meja. Istirahat pendek bergiliran, bukan barengan.
  const phase = (Math.floor(tick / 2) + index) % 8;
  const desk = DESK_SPOT[emp.nickname] ?? { x: 46, y: 16 };
  if (phase < 6) {
    return { ...desk, pose: "desk", face: 1, label: "kerja di meja" };
  }
  if (phase === 6) {
    const breaks = [
      { x: desk.x, y: 48, pose: "walk" as const, face: 1 as const, label: "jalan ke pantry" },
      { x: 82, y: 18, pose: "coffee" as const, face: -1 as const, label: "ngopi" },
      { x: 40, y: 48, pose: "chat" as const, face: (index % 2 ? -1 : 1) as 1 | -1, label: "ngobrol sebentar" },
      { x: 54, y: 82, pose: "lounge" as const, face: 1 as const, label: "duduk santai" },
    ];
    return breaks[index % breaks.length];
  }
  return { ...desk, pose: "walk", face: -1, label: "kembali ke meja" };
}

function CityMap3D({
  employees,
  onSelect,
}: {
  employees: AiEmployee[];
  onSelect: (emp: AiEmployee) => void;
}) {
  const clusters = new Map<string, AiEmployee[]>();
  for (const emp of employees) {
    const key = `${emp.homeLocation.x},${emp.homeLocation.y},${emp.homeLocation.label}`;
    const list = clusters.get(key) ?? [];
    list.push(emp);
    clusters.set(key, list);
  }

  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-sky-500/20 bg-gradient-to-b from-sky-300 from-40% to-green-800 to-40% shadow-2xl shadow-sky-950/40 [perspective:900px]">
      <div className="absolute inset-[8%_4%_6%] origin-center rounded-2xl bg-[#3f7d46] shadow-xl [transform:rotateX(52deg)_rotateZ(-8deg)_scale(1.08)]">
        <div className="absolute right-[4%] left-[4%] h-3.5 bg-gray-600" style={{ top: "46%" }} />
        <div className="absolute top-[4%] bottom-[4%] w-3.5 bg-gray-600" style={{ left: "50%" }} />
        <div className="absolute right-[4%] left-[4%] h-1.5 bg-gray-600/80" style={{ top: "28%" }} />
        <div className="absolute right-[4%] left-[4%] h-1.5 bg-gray-600/80" style={{ top: "72%" }} />
        <div className="absolute top-[4%] bottom-[4%] w-1.5 bg-gray-600/80" style={{ left: "22%" }} />
        <div className="absolute top-[4%] bottom-[4%] w-1.5 bg-gray-600/80" style={{ left: "78%" }} />
        <div className="absolute top-[18%] left-[8%] h-4 w-[70%] rotate-[18deg] rounded-full bg-gradient-to-b from-sky-400 to-sky-700" />

        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="absolute w-4 -translate-y-full rounded-t-sm bg-gradient-to-b from-slate-300 to-slate-500 shadow-[6px_6px_0_rgba(15,23,42,0.35)]" style={{ left: `${18 + i * 12}%`, top: `${58 + (i % 2) * 6}%`, height: 18 + (i % 3) * 10 }} />
        ))}

        <div className="absolute z-20 w-12 -translate-x-1/2 -translate-y-full" style={{ left: "50%", top: "46%" }}>
          <div className="mx-auto h-3.5 w-7 bg-amber-400 [clip-path:polygon(50%_0,100%_100%,0_100%)]" />
          <div className="h-20 rounded-t bg-[repeating-linear-gradient(#312e81_0_8px,#4338ca_8px_10px)] shadow-[10px_12px_0_rgba(15,23,42,0.4)]" />
          <p className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-1 text-[9px] font-bold text-indigo-100">Nexora HQ · Magelang</p>
        </div>

        {Array.from(clusters.values()).map((group) => (
          <div
            key={group[0].id}
            className="absolute z-10 flex -translate-y-full gap-1"
            style={{ left: `${group[0].homeLocation.x}%`, top: `${group[0].homeLocation.y}%` }}
          >
            {group.map((emp) => (
              <House3D key={emp.id} label={emp.nickname} />
            ))}
            <p className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-1 text-[9px] font-bold text-amber-200">{group[0].homeLocation.label}</p>
          </div>
        ))}

        {employees.map((emp) => {
          const commuting = emp.shift.locationStatus.includes("COMMUTING");
          return (
            <button
              key={emp.id}
              type="button"
              className="absolute z-30 flex w-12 -translate-x-1/2 -translate-y-full flex-col items-center bg-transparent"
              style={{
                left: `${emp.shift.currentMapPoint.x}%`,
                top: `${emp.shift.currentMapPoint.y}%`,
              }}
              onClick={() => onSelect(emp)}
              title={emp.shift.statusLabel}
            >
              {commuting ? (
                <CarSprite goingHome={emp.shift.locationStatus === "COMMUTING_HOME"} />
              ) : (
                <PersonSprite name={emp.nickname} walking={false} scale={0.9} />
              )}
              <span className="mt-px whitespace-nowrap rounded bg-black/75 px-1 text-[9px] font-bold text-white">
                {emp.nickname}
                {commuting ? ` ${emp.shift.commuteProgress}%` : ""}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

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
            /* TAB 1: DENAH KANTOR INDOOR (3D ARCHITECTURAL DECK) */
            <div className="space-y-6">
              <Office3DViewer
                employees={employees}
                onSelectEmployee={openEmployeeDrawer}
                targetEmployeeId={selectedEmp?.id}
              />
            </div>
          ) : (
            /* TAB 2: LIVE CITY MAP TRACKER INTERAKTIF GOOGLE MAPS STYLE */
            <div className="space-y-4">
              {/* Map Header & Time Simulator Bar */}
              <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#0c0d14] p-4 md:flex-row md:items-center md:justify-between shadow-xl">
                <div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-indigo-400" />
                    <span className="text-sm font-bold text-white">
                      Live City Navigator — Kota Magelang
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Peta rute GPS komuter live 9 staf Nexora Studio. Klik Nexora HQ atau ikon staf di peta untuk masuk ke denah kantor.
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
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] px-1">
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

              {/* 3D City Scene with 4-Story Building, Rooftop Pool, Sky Cafe & 9 Houses */}
              <City3DScene
                employees={employees}
                onSelectEmployee={openEmployeeDrawer}
                onEnterFloorPlan={() => setActiveTab("INDOOR")}
              />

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

function FloorRoom({
  className,
  accent,
  title,
  caption,
  children,
}: {
  className: string;
  accent: "indigo" | "violet" | "pink" | "cyan";
  title: string;
  caption: string;
  children: React.ReactNode;
}) {
  const tone = {
    indigo: "border-indigo-400/25 bg-indigo-950/25 text-indigo-200",
    violet: "border-violet-400/25 bg-violet-950/25 text-violet-200",
    pink: "border-pink-400/25 bg-pink-950/25 text-pink-200",
    cyan: "border-cyan-400/25 bg-cyan-950/25 text-cyan-200",
  }[accent];

  return (
    <div className={`${className} rounded-md border p-2 ${tone}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate text-[10px] font-bold uppercase tracking-wider">
          {title}
        </p>
        <p className="truncate text-[9px] text-zinc-500">{caption}</p>
      </div>
      <div className="mt-1 h-[calc(100%-18px)]">{children}</div>
    </div>
  );
}



