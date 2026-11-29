"use client";

import React, { useRef, useState, useEffect } from "react";
import Link from "next/link";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Building2,
  Users,
  Server,
  Sparkles,
  Layers,
  Coffee,
  Info,
  ChevronUp,
  ChevronDown,
  Monitor,
  Eye,
  Zap,
} from "lucide-react";

export interface AiEmployee {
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

export type FloorLevel = 1 | 2 | 3 | 4;

interface FloorMeta {
  level: FloorLevel;
  name: string;
  tagline: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  glow: string;
  rooms: string[];
}

const TOWER_FLOORS: Record<FloorLevel, FloorMeta> = {
  4: {
    level: 4,
    name: "Level 4: Sky Oasis & Rooftop Executive",
    tagline: "Infinity Pool, Sky Lounge & Executive Boardroom",
    badge: "Penthouse Level",
    icon: Sparkles,
    accentColor: "border-sky-400/40 text-sky-300",
    glow: "rgba(56, 189, 248, 0.25)",
    rooms: ["Executive Boardroom", "Infinity Sky Oasis", "Espresso Bar Lounge"],
  },
  3: {
    level: 3,
    name: "Level 3: IT Engineering & Neural Server Deck",
    tagline: "High-Performance AI Racks, DevOps & IT Helpdesk",
    badge: "Tech Core",
    icon: Server,
    accentColor: "border-cyan-400/40 text-cyan-300",
    glow: "rgba(6, 182, 212, 0.25)",
    rooms: ["IT Server Blade Room", "Backend & Infra Lab", "Frontend UI Lab"],
  },
  2: {
    level: 2,
    name: "Level 2: Creative & Video Production Studio",
    tagline: "Video Editing Suites, 4K Softbox Stage & Concept Room",
    badge: "Studio Wing",
    icon: Eye,
    accentColor: "border-pink-400/40 text-pink-300",
    glow: "rgba(236, 72, 153, 0.25)",
    rooms: ["Video Production Stage", "Copywriting Pod", "Render Farm"],
  },
  1: {
    level: 1,
    name: "Level 1: Marketing & Growth Command Center",
    tagline: "Campaign Strategist, Ads Analytics & Main Entrance",
    badge: "Lobby & Growth",
    icon: Users,
    accentColor: "border-indigo-400/40 text-indigo-300",
    glow: "rgba(99, 102, 241, 0.25)",
    rooms: ["Marketing Command Hub", "Growth War Room", "Pantry & Lobby"],
  },
};

interface Office3DViewerProps {
  employees: AiEmployee[];
  onSelectEmployee: (emp: AiEmployee) => void;
  targetEmployeeId?: string | null;
}

export function Office3DViewer({
  employees,
  onSelectEmployee,
  targetEmployeeId,
}: Office3DViewerProps) {
  // Navigation & Interactive View States
  const [activeFloor, setActiveFloor] = useState<FloorLevel>(3);
  const [viewMode, setViewMode] = useState<"building-cutaway" | "floor-deck">("building-cutaway");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPoint, setStartPoint] = useState({ x: 0, y: 0 });

  const containerRef = useRef<HTMLDivElement>(null);

  const handleZoom = (delta: number) => {
    setZoom((prev) => Math.min(2.4, Math.max(0.6, prev + delta)));
  };

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    setStartPoint({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPan({
      x: e.clientX - startPoint.x,
      y: e.clientY - startPoint.y,
    });
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  // Wheel zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom((z) => Math.min(2.4, Math.max(0.6, z + delta)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Filter employees per floor
  const employeesByFloor: Record<FloorLevel, AiEmployee[]> = {
    4: [], // Boardroom / Pool
    3: employees.filter((e) => e.department === "IT"), // Bintang, Fikri, Faiz, Hana
    2: employees.filter((e) => e.department === "CONTENT"), // Bela, Apta
    1: employees.filter((e) => e.department === "MARKETING"), // Ibul, Qowiy, Angga
  };

  const currentFloorMeta = TOWER_FLOORS[activeFloor];

  return (
    <div className="relative flex flex-col rounded-2xl border border-white/10 bg-[#07080e] overflow-hidden shadow-2xl">
      {/* 3D Top Architectural Header */}
      <div className="relative z-30 flex flex-wrap items-center justify-between border-b border-white/[0.08] bg-[#0c0e17]/85 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 text-indigo-300 ring-1 ring-indigo-500/40 shadow-inner">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white tracking-wide">
                NEXORA SKYSCRAPER HQ (KOTA MAGELANG)
              </span>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
                Gedung Berdiri 3D 4-Lantai
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Menara kantor vertikal berarsitektur futuristik • Pilih lantai untuk inspeksi • Drag & zoom interaktif
            </p>
          </div>
        </div>

        {/* View Switcher & Floor Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Mode Switcher */}
          <div className="flex rounded-lg border border-white/10 bg-black/40 p-1">
            <button
              type="button"
              onClick={() => setViewMode("building-cutaway")}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition ${
                viewMode === "building-cutaway"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Gedung Vertikal 3D</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("floor-deck")}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition ${
                viewMode === "floor-deck"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Denah Lantai Aktif</span>
            </button>
          </div>

          {/* Quick Floor Selector Buttons */}
          <div className="flex items-center rounded-lg border border-white/10 bg-black/40 p-1 gap-1">
            {([4, 3, 2, 1] as FloorLevel[]).map((lvl) => {
              const meta = TOWER_FLOORS[lvl];
              const count = employeesByFloor[lvl].length;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setActiveFloor(lvl)}
                  className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold transition ${
                    activeFloor === lvl
                      ? "bg-indigo-500/30 text-indigo-300 ring-1 ring-indigo-400/50"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                  }`}
                  title={meta.name}
                >
                  <span>L{lvl}</span>
                  {count > 0 && (
                    <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-indigo-500/50 text-[9px] text-white">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/40 p-1">
            <button
              type="button"
              onClick={() => handleZoom(0.15)}
              className="rounded p-1 text-zinc-300 hover:bg-white/10"
              title="Zoom In (+)"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <span className="px-1 text-[11px] font-mono text-zinc-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => handleZoom(-0.15)}
              className="rounded p-1 text-zinc-300 hover:bg-white/10"
              title="Zoom Out (-)"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              title="Reset Tampilan"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main 3D Skyscraper Viewport */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative h-[720px] w-full cursor-grab overflow-hidden bg-[#06070d] select-none ${
          isPanning ? "cursor-grabbing" : ""
        }`}
        style={{
          perspective: "1600px",
          perspectiveOrigin: "50% 50%",
        }}
      >
        {/* Futuristic Night Sky & Horizon Ambient Glow */}
        <div
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            backgroundImage: `
              radial-gradient(ellipse at 50% 20%, rgba(99,102,241,0.18) 0%, transparent 70%),
              radial-gradient(circle at 80% 80%, rgba(6,182,212,0.12) 0%, transparent 50%),
              linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)
            `,
            backgroundSize: "100% 100%, 100% 100%, 40px 40px, 40px 40px",
          }}
        />

        {/* 3D Transform Stage Container */}
        <div
          className="absolute left-1/2 top-1/2 h-[720px] w-[1100px] origin-center transition-transform duration-150 ease-out"
          style={{
            transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformStyle: "preserve-3d",
          }}
        >
          {viewMode === "building-cutaway" ? (
            /* ================= MODE 1: GEDUNG BERDIRI 3D (4 TIER TOWER) ================= */
            <div
              className="relative mx-auto flex h-full w-[880px] flex-col items-center justify-center transition-all duration-500"
              style={{
                transform: "rotateX(14deg) rotateY(-8deg)",
                transformStyle: "preserve-3d",
              }}
            >
              {/* Penthouse Spire & Rooftop Crown */}
              <div
                className="relative z-40 flex flex-col items-center"
                style={{ transform: "translateZ(30px)" }}
              >
                {/* Antena Pemancar Satelit */}
                <div className="h-14 w-1.5 bg-gradient-to-t from-indigo-500 to-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.8)]" />
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-ping shadow-[0_0_15px_#22d3ee]" />

                {/* Glass Helipad / Crown Roof */}
                <div className="relative -mt-1 h-9 w-64 rounded-t-2xl border-2 border-cyan-400/50 bg-gradient-to-r from-cyan-950/80 via-indigo-950/90 to-cyan-950/80 shadow-[0_0_35px_rgba(6,182,212,0.4)] flex items-center justify-center">
                  <span className="text-[10px] font-black tracking-[0.3em] text-cyan-200">
                    NEXORA TOWER • MAGELANG
                  </span>
                </div>
              </div>

              {/* Tower Vertical Slices (Level 4 down to Level 1) */}
              <div className="relative flex w-[780px] flex-col gap-3 py-2">
                {([4, 3, 2, 1] as FloorLevel[]).map((level) => {
                  const meta = TOWER_FLOORS[level];
                  const floorStaff = employeesByFloor[level];
                  const isCurrent = activeFloor === level;
                  const Icon = meta.icon;

                  return (
                    <div
                      key={level}
                      onClick={() => setActiveFloor(level)}
                      className={`group relative cursor-pointer rounded-2xl border transition-all duration-400 ${
                        isCurrent
                          ? "border-indigo-400/80 bg-gradient-to-r from-[#14172b] via-[#1a1e38] to-[#14172b] shadow-[0_15px_40px_rgba(99,102,241,0.25)] scale-[1.02]"
                          : "border-white/10 bg-[#0c0e18]/85 hover:border-white/25 hover:bg-[#111322] hover:scale-[1.008]"
                      } p-4`}
                      style={{
                        transform: `translateZ(${isCurrent ? "40px" : "15px"})`,
                        boxShadow: isCurrent
                          ? `0 20px 40px -10px ${meta.glow}, inset 0 1px 0 rgba(255,255,255,0.2)`
                          : "0 10px 20px rgba(0,0,0,0.4)",
                      }}
                    >
                      {/* Floor Ambient Neon Glass Façade Accent */}
                      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                              isCurrent
                                ? "border-indigo-400 bg-indigo-500/20 text-indigo-300"
                                : "border-white/10 bg-white/5 text-zinc-400"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold text-white tracking-wide">
                                {meta.name}
                              </h3>
                              <span
                                className={`rounded px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                  isCurrent
                                    ? "bg-indigo-500 text-white"
                                    : "bg-white/10 text-zinc-300"
                                }`}
                              >
                                {meta.badge}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-400">{meta.tagline}</p>
                          </div>
                        </div>

                        {/* Interactive Inspect button */}
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-zinc-400">
                            {floorStaff.length} AI Staff
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveFloor(level);
                              setViewMode("floor-deck");
                            }}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                              isCurrent
                                ? "bg-indigo-600 text-white hover:bg-indigo-500"
                                : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                            }`}
                          >
                            Buka Denah 3D →
                          </button>
                        </div>
                      </div>

                      {/* Floor Interior 3D Cutaway Preview */}
                      <div className="mt-3 flex items-center justify-between gap-4">
                        {/* Room Pods List */}
                        <div className="flex flex-wrap gap-2">
                          {meta.rooms.map((rm, idx) => (
                            <span
                              key={idx}
                              className="rounded-md border border-white/[0.06] bg-black/40 px-2.5 py-1 text-[10px] text-zinc-300"
                            >
                              • {rm}
                            </span>
                          ))}
                        </div>

                        {/* Live Staff Avatar Bubbles on this floor */}
                        <div className="flex items-center gap-2">
                          {floorStaff.length > 0 ? (
                            floorStaff.map((emp) => (
                              <div
                                key={emp.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectEmployee(emp);
                                }}
                                className="group/avatar relative flex flex-col items-center cursor-pointer transition-transform hover:scale-120"
                                title={`${emp.name} (${emp.role})`}
                              >
                                <div className="h-8 w-8 rounded-full border-2 border-indigo-400/60 bg-zinc-900 shadow-lg overflow-hidden ring-1 ring-black">
                                  <img
                                    src={emp.avatarUrl}
                                    alt={emp.nickname}
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                                <span className="mt-0.5 text-[8px] font-bold text-zinc-300">
                                  {emp.nickname}
                                </span>
                              </div>
                            ))
                          ) : (
                            <span className="text-[10px] italic text-zinc-500">
                              Lounge Area / Executive Deck
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tower Podium Base & Foundation */}
              <div
                className="relative z-20 h-10 w-[820px] rounded-b-2xl border-2 border-indigo-500/30 bg-gradient-to-r from-[#0d0f1a] via-[#171a2e] to-[#0d0f1a] shadow-[0_20px_50px_rgba(0,0,0,0.8)] flex items-center justify-between px-6"
                style={{ transform: "translateZ(10px)" }}
              >
                <div className="flex items-center gap-2 text-[10px] font-bold text-indigo-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>GROUND LOBBY & SECURITY PORTAL</span>
                </div>
                <span className="text-[9px] text-zinc-500">
                  Nexora HQ Tower Foundation • Magelang Center
                </span>
              </div>
            </div>
          ) : (
            /* ================= MODE 2: DENAH LANTAI AKTIF (DETAILED DECK) ================= */
            <div
              className="relative mx-auto h-[620px] w-[980px] rounded-3xl border-2 border-indigo-500/30 bg-[#0d0f1a] p-6 shadow-2xl transition-all duration-500"
              style={{
                transform: "rotateX(26deg) rotateZ(-8deg)",
                transformStyle: "preserve-3d",
                boxShadow: "0 40px 80px rgba(0,0,0,0.9), 0 0 50px rgba(99,102,241,0.15)",
              }}
            >
              {/* Floor Deck Header */}
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white tracking-wide">
                      {currentFloorMeta.name}
                    </h3>
                    <p className="text-xs text-zinc-400">{currentFloorMeta.tagline}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setViewMode("building-cutaway")}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10 transition"
                >
                  ← Kembali ke Gedung Vertikal
                </button>
              </div>

              {/* Floor Interactive Layout Blueprint */}
              <div className="relative mt-6 h-[460px] w-full rounded-2xl border border-white/10 bg-[#080911] p-4 overflow-hidden">
                {/* Blueprint grid lines */}
                <div
                  className="absolute inset-0 opacity-20 pointer-events-none"
                  style={{
                    backgroundImage:
                      "linear-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.08) 1px, transparent 1px)",
                    backgroundSize: "32px 32px",
                  }}
                />

                {/* Render Room Zones based on Active Floor */}
                {activeFloor === 3 && (
                  /* LEVEL 3: IT SERVER & CODE LAB */
                  <div className="relative h-full w-full">
                    <div className="flex justify-between h-full gap-4">
                      {/* Server Blade Rack Pod */}
                      <div className="flex-1 rounded-2xl border border-cyan-500/30 bg-cyan-950/20 p-4">
                        <div className="flex items-center gap-2 border-b border-cyan-500/20 pb-2">
                          <Server className="h-4 w-4 text-cyan-400" />
                          <h4 className="text-xs font-bold text-cyan-200">
                            Neural Server Blade Vault
                          </h4>
                        </div>
                        <div className="mt-4 flex gap-3">
                          {[1, 2, 3].map((r) => (
                            <div
                              key={r}
                              className="h-48 w-20 rounded-xl border border-cyan-400/50 bg-[#0b1420] p-2 flex flex-col justify-between shadow-[0_0_15px_rgba(6,182,212,0.3)]"
                            >
                              <div className="space-y-1.5">
                                {[1, 2, 3, 4].map((s) => (
                                  <div key={s} className="flex justify-between items-center">
                                    <span className="h-1.5 w-6 bg-cyan-400/80 rounded" />
                                    <span className="h-1.5 w-1.5 bg-emerald-400 rounded-full animate-ping" />
                                  </div>
                                ))}
                              </div>
                              <span className="text-[8px] font-mono text-cyan-300 text-center">
                                RACK 0{r}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Workstations Pod */}
                      <div className="flex-1 rounded-2xl border border-indigo-500/30 bg-indigo-950/20 p-4">
                        <div className="flex items-center gap-2 border-b border-indigo-500/20 pb-2">
                          <Monitor className="h-4 w-4 text-indigo-400" />
                          <h4 className="text-xs font-bold text-indigo-200">
                            Engineering Workstations
                          </h4>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-4">
                          {employeesByFloor[3].map((emp) => (
                            <div
                              key={emp.id}
                              onClick={() => onSelectEmployee(emp)}
                              className="cursor-pointer rounded-xl border border-white/10 bg-black/40 p-3 transition hover:border-indigo-400 hover:scale-105"
                            >
                              <div className="flex items-center gap-2">
                                <img
                                  src={emp.avatarUrl}
                                  alt={emp.nickname}
                                  className="h-8 w-8 rounded-full border border-cyan-400"
                                />
                                <div>
                                  <p className="text-xs font-bold text-white">{emp.nickname}</p>
                                  <p className="text-[10px] text-zinc-400">{emp.role}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeFloor === 2 && (
                  /* LEVEL 2: CREATIVE PRODUCTION STUDIO */
                  <div className="relative h-full w-full flex gap-4">
                    <div className="flex-1 rounded-2xl border border-pink-500/30 bg-pink-950/20 p-4">
                      <div className="flex items-center gap-2 border-b border-pink-500/20 pb-2">
                        <Eye className="h-4 w-4 text-pink-400" />
                        <h4 className="text-xs font-bold text-pink-200">
                          Video & 3D Production Studio
                        </h4>
                      </div>
                      <div className="mt-6 flex items-center justify-around">
                        <div className="flex flex-col items-center">
                          <div className="h-12 w-20 rounded-lg border-2 border-pink-400 bg-pink-100 shadow-[0_0_20px_rgba(244,114,182,0.8)]" />
                          <div className="mt-1 h-12 w-1.5 bg-zinc-600" />
                          <span className="text-[9px] font-bold text-pink-300">Softbox 4K</span>
                        </div>
                        <div className="space-y-3">
                          {employeesByFloor[2].map((emp) => (
                            <div
                              key={emp.id}
                              onClick={() => onSelectEmployee(emp)}
                              className="cursor-pointer rounded-xl border border-white/10 bg-black/40 p-3 transition hover:border-pink-400 hover:scale-105 flex items-center gap-2"
                            >
                              <img
                                src={emp.avatarUrl}
                                alt={emp.nickname}
                                className="h-8 w-8 rounded-full border border-pink-400"
                              />
                              <div>
                                <p className="text-xs font-bold text-white">{emp.nickname}</p>
                                <p className="text-[10px] text-zinc-400">{emp.role}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeFloor === 1 && (
                  /* LEVEL 1: MARKETING & GROWTH COMMAND */
                  <div className="relative h-full w-full flex gap-4">
                    <div className="flex-1 rounded-2xl border border-indigo-500/30 bg-indigo-950/20 p-4">
                      <div className="flex items-center gap-2 border-b border-indigo-500/20 pb-2">
                        <Users className="h-4 w-4 text-indigo-400" />
                        <h4 className="text-xs font-bold text-indigo-200">
                          Growth & Campaign Hub
                        </h4>
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-3">
                        {employeesByFloor[1].map((emp) => (
                          <div
                            key={emp.id}
                            onClick={() => onSelectEmployee(emp)}
                            className="cursor-pointer rounded-xl border border-white/10 bg-black/40 p-3 transition hover:border-indigo-400 hover:scale-105 flex flex-col items-center text-center"
                          >
                            <img
                              src={emp.avatarUrl}
                              alt={emp.nickname}
                              className="h-10 w-10 rounded-full border border-indigo-400"
                            />
                            <p className="mt-2 text-xs font-bold text-white">{emp.nickname}</p>
                            <p className="text-[9px] text-zinc-400">{emp.role}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeFloor === 4 && (
                  /* LEVEL 4: SKY OASIS ROOFTOP */
                  <div className="relative h-full w-full flex gap-4">
                    <div className="flex-1 rounded-2xl border border-sky-400/30 bg-sky-950/20 p-4">
                      <div className="flex items-center justify-between border-b border-sky-400/20 pb-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-sky-400" />
                          <h4 className="text-xs font-bold text-sky-200">
                            Executive Infinity Sky Oasis
                          </h4>
                        </div>
                        <Link
                          href="/office/meeting"
                          className="rounded-lg border border-violet-400/40 bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-200 hover:bg-violet-500/30 transition"
                        >
                          Masuk Rapat →
                        </Link>
                      </div>
                      {/* Infinity Pool Water Surface */}
                      <div className="relative mt-4 h-56 w-full rounded-xl border border-sky-300/40 overflow-hidden shadow-[inset_0_0_30px_rgba(14,165,233,0.5)]">
                        <div
                          className="absolute inset-0 bg-gradient-to-br from-sky-400/40 via-cyan-500/30 to-blue-600/40 animate-pulse"
                          style={{
                            backgroundImage: `
                              radial-gradient(circle at 30% 30%, rgba(255,255,255,0.2) 0%, transparent 40%),
                              radial-gradient(circle at 70% 70%, rgba(56,189,248,0.3) 0%, transparent 50%)
                            `,
                          }}
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <p className="text-xs font-bold text-sky-100 uppercase tracking-widest bg-black/40 px-3 py-1 rounded-full border border-sky-300/30 backdrop-blur-sm">
                            Rooftop Relaxation Deck & Heated Pool
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Floating Building Floor Indicator */}
        <div className="absolute bottom-4 left-4 z-30 flex items-center gap-2 rounded-xl border border-white/10 bg-black/80 px-3 py-2 backdrop-blur-md">
          <Building2 className="h-4 w-4 text-indigo-400" />
          <div className="text-[11px] text-zinc-300">
            <span className="font-semibold text-white">Gedung Berdiri Nexora:</span> 4 Lantai Vertikal • Total 9 Staf AI
          </div>
        </div>
      </div>
    </div>
  );
}
