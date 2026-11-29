"use client";

import React, { useRef, useState, useEffect } from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Navigation,
  Car,
  Building2,
  Home,
  MapPin,
  Clock,
  Layers,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { AiEmployee } from "./office-3d-viewer";

interface CityMapInteractiveProps {
  employees: AiEmployee[];
  onSelectEmployee: (emp: AiEmployee) => void;
  onEnterOffice: () => void;
}

// Magelang City Landmark locations (scaled to 1200 x 800 map canvas)
const MAGELANG_LANDMARKS = [
  { id: "alun-alun", name: "Alun-Alun Magelang", x: 600, y: 350, type: "PARK" },
  { id: "kyai-langgeng", name: "Taman Kyai Langgeng", x: 400, y: 480, type: "PARK" },
  { id: "borobudur", name: "Candi Borobudur Area", x: 250, y: 700, type: "HERITAGE" },
  { id: "tidar", name: "Bukit Tidar (Paku Tanah Jawa)", x: 700, y: 550, type: "NATURE" },
  { id: "artos", name: "Artos Mall Magelang", x: 800, y: 380, type: "COMMERCIAL" },
];

export function CityMapInteractive({
  employees,
  onSelectEmployee,
  onEnterOffice,
}: CityMapInteractiveProps) {
  // Zoom & Pan state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPoint, setStartPoint] = useState({ x: 0, y: 0 });
  const [mapStyle, setMapStyle] = useState<"dark-vector" | "satellite">("dark-vector");
  const [selectedPin, setSelectedPin] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  const handleZoom = (delta: number) => {
    setZoom((z) => Math.min(2.5, Math.max(0.6, z + delta)));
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
      const delta = e.deltaY > 0 ? -0.12 : 0.12;
      setZoom((z) => Math.min(2.5, Math.max(0.6, z + delta)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // HQ Center on the 1200x800 map
  const HQ_POS = { x: 600, y: 400 };

  // Calculate live count of employees in office
  const atOfficeCount = employees.filter(
    (e) => e.shift?.locationStatus === "AT_OFFICE"
  ).length;

  return (
    <div className="relative flex flex-col rounded-2xl border border-white/10 bg-[#090b10] overflow-hidden shadow-2xl">
      {/* Google Maps Style Header Bar */}
      <div className="relative z-30 flex flex-wrap items-center justify-between border-b border-white/[0.08] bg-[#0d0f17]/85 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-500/40">
            <Navigation className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white tracking-wide">
                NEXORA CITY NAVIGATOR — KOTA MAGELANG
              </span>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
                Live GPS Sync
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Peta komuter interaktif real-time • Drag untuk geser • Scroll untuk zoom • Klik pin untuk detail
            </p>
          </div>
        </div>

        {/* Map Controls */}
        <div className="flex items-center gap-2">
          {/* Map style toggle */}
          <div className="flex rounded-lg border border-white/10 bg-black/40 p-1">
            <button
              type="button"
              onClick={() => setMapStyle("dark-vector")}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition ${
                mapStyle === "dark-vector"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Dark Theme
            </button>
            <button
              type="button"
              onClick={() => setMapStyle("satellite")}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition ${
                mapStyle === "satellite"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Satellite
            </button>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/40 p-1">
            <button
              type="button"
              onClick={() => handleZoom(0.2)}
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
              onClick={() => handleZoom(-0.2)}
              className="rounded p-1 text-zinc-300 hover:bg-white/10"
              title="Zoom Out (-)"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              title="Reset Peta"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive Map Viewport */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative h-[680px] w-full cursor-grab overflow-hidden select-none ${
          isPanning ? "cursor-grabbing" : ""
        } ${mapStyle === "satellite" ? "bg-[#0b171c]" : "bg-[#0a0c14]"}`}
      >
        {/* Transform Container with 1200 x 800 SVG coordinate system */}
        <div
          className="absolute left-1/2 top-1/2 h-[800px] w-[1200px] -translate-x-1/2 -translate-y-1/2 transition-transform duration-100 ease-out"
          style={{
            transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {/* Base SVG Map Grid, Arterial Highways, and Kali Progo River */}
          <svg className="absolute inset-0 h-full w-full pointer-events-none">
            {/* Grid Pattern */}
            <defs>
              <pattern
                id="city-grid"
                width="40"
                height="40"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke={mapStyle === "satellite" ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.04)"}
                  strokeWidth="1"
                />
              </pattern>
              {/* Radial gradient for HQ radar beam */}
              <radialGradient id="hq-radar" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(99, 102, 241, 0.35)" />
                <stop offset="60%" stopColor="rgba(99, 102, 241, 0.08)" />
                <stop offset="100%" stopColor="transparent" />
              </radialGradient>
            </defs>

            <rect width="100%" height="100%" fill="url(#city-grid)" />

            {/* Kali Progo / Elo River flowing through Magelang */}
            <path
              d="M 150 0 C 220 200, 310 350, 360 550 C 400 700, 480 750, 520 800"
              fill="none"
              stroke="#0284c7"
              strokeWidth="18"
              strokeLinecap="round"
              opacity={mapStyle === "satellite" ? "0.6" : "0.45"}
            />
            {/* River highlight */}
            <path
              d="M 150 0 C 220 200, 310 350, 360 550 C 400 700, 480 750, 520 800"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.8"
            />

            {/* Magelang Main Ring Road & Arterial Highways (Jl. Pemuda, Jl. Jendral Sudirman, Jl. Magelang-Yogya) */}
            <g stroke="#334155" strokeWidth="12" strokeLinecap="round" fill="none" opacity="0.65">
              {/* Jl. Pemuda (Pecinan Magelang) */}
              <line x1="200" y1="400" x2="1050" y2="400" />
              {/* Jl. Sudirman (North-South Arterial) */}
              <line x1="600" y1="50" x2="600" y2="750" />
              {/* Ring Road South towards Yogyakarta */}
              <path d="M 600 400 L 950 650" />
              {/* Northwest Road towards Secang/Semarang */}
              <path d="M 600 400 L 250 150" />
              {/* Southwest Road towards Borobudur */}
              <path d="M 600 400 L 300 700" />
            </g>

            {/* Highway Center Lines (Yellow Dash) */}
            <g stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="6,8" fill="none" opacity="0.5">
              <line x1="200" y1="400" x2="1050" y2="400" />
              <line x1="600" y1="50" x2="600" y2="750" />
              <path d="M 600 400 L 950 650" />
              <path d="M 600 400 L 250 150" />
              <path d="M 600 400 L 300 700" />
            </g>

            {/* Live Commute Route Paths (Dash Animated) */}
            {employees.map((emp) => {
              const home = getMapCoords(emp.homeLocation.x, emp.homeLocation.y);
              return (
                <path
                  key={`route-${emp.id}`}
                  d={`M ${home.x} ${home.y} Q ${(home.x + HQ_POS.x) / 2 + 30} ${
                    (home.y + HQ_POS.y) / 2 - 20
                  } ${HQ_POS.x} ${HQ_POS.y}`}
                  fill="none"
                  stroke={
                    emp.shift?.locationStatus.includes("COMMUTING")
                      ? "#6366f1"
                      : "rgba(255,255,255,0.12)"
                  }
                  strokeWidth={emp.shift?.locationStatus.includes("COMMUTING") ? "3" : "1.5"}
                  strokeDasharray={emp.shift?.locationStatus.includes("COMMUTING") ? "6,6" : "4,6"}
                  opacity={emp.shift?.locationStatus.includes("COMMUTING") ? "0.9" : "0.3"}
                />
              );
            })}

            {/* HQ Radar Pulse Circle */}
            <circle cx={HQ_POS.x} cy={HQ_POS.y} r="180" fill="url(#hq-radar)" />
            <circle
              cx={HQ_POS.x}
              cy={HQ_POS.y}
              r="120"
              fill="none"
              stroke="#6366f1"
              strokeWidth="1"
              opacity="0.3"
            />
            <circle
              cx={HQ_POS.x}
              cy={HQ_POS.y}
              r="60"
              fill="none"
              stroke="#6366f1"
              strokeWidth="1"
              opacity="0.5"
            />
          </svg>

          {/* Landmarks of Kota Magelang */}
          {MAGELANG_LANDMARKS.map((lm) => (
            <div
              key={lm.id}
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{ left: `${lm.x}px`, top: `${lm.y}px` }}
            >
              <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-300 backdrop-blur-sm shadow-md">
                <MapPin className="h-3 w-3 text-emerald-400" />
                <span>{lm.name}</span>
              </div>
            </div>
          ))}

          {/* ================= NEXORA HQ PIN (INTERACTIVE - CLICK TO ENTER OFFICE) ================= */}
          <div
            onClick={onEnterOffice}
            className="group absolute z-30 -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-110"
            style={{ left: `${HQ_POS.x}px`, top: `${HQ_POS.y}px` }}
          >
            {/* Pulsing ring */}
            <span className="absolute -inset-4 rounded-full border-2 border-indigo-500 animate-ping opacity-60" />

            <div className="relative flex flex-col items-center">
              {/* Tooltip Header to click and enter */}
              <div className="mb-1 flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-950 px-3 py-1 text-xs font-bold text-white shadow-2xl backdrop-blur-md">
                <Building2 className="h-3.5 w-3.5 text-indigo-300 animate-pulse" />
                <span>Nexora HQ Tower</span>
                <span className="rounded bg-indigo-500 px-1.5 py-0.2 text-[9px] font-extrabold text-white">
                  {atOfficeCount} AI Hadir
                </span>
                <span className="flex items-center gap-0.5 text-[10px] text-indigo-300 font-semibold group-hover:underline">
                  Masuk Denah <ExternalLink className="h-3 w-3" />
                </span>
              </div>

              {/* 3D Glass HQ Tower Icon Pin */}
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-indigo-400 bg-[#151930] text-indigo-300 shadow-[0_0_30px_rgba(99,102,241,0.6)]">
                <Building2 className="h-7 w-7 text-indigo-200" />
              </div>
              <div className="h-2 w-2 rotate-45 bg-indigo-500 -mt-1" />
            </div>
          </div>

          {/* ================= EMPLOYEE HOME PINS & COMMUTE VEHICLES ================= */}
          {employees.map((emp) => {
            const home = getMapCoords(emp.homeLocation.x, emp.homeLocation.y);
            const isCommuting = emp.shift?.locationStatus.includes("COMMUTING");
            const currentPos = getMapCoords(
              emp.shift?.currentMapPoint?.x ?? emp.homeLocation.x,
              emp.shift?.currentMapPoint?.y ?? emp.homeLocation.y
            );

            return (
              <React.Fragment key={emp.id}>
                {/* Home Marker */}
                <div
                  onClick={() => onSelectEmployee(emp)}
                  className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-115"
                  style={{ left: `${home.x}px`, top: `${home.y}px` }}
                >
                  <div className="flex flex-col items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-400/50 bg-[#1f1a14] text-amber-300 shadow-lg">
                      <Home className="h-4 w-4" />
                    </div>
                    <span className="mt-1 whitespace-nowrap rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 ring-1 ring-amber-500/20">
                      Rumah {emp.nickname}
                    </span>
                  </div>
                </div>

                {/* Live Position / Commuter Avatar */}
                <div
                  onClick={() => onSelectEmployee(emp)}
                  className="group absolute z-30 -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-all duration-700 ease-linear hover:scale-125"
                  style={{ left: `${currentPos.x}px`, top: `${currentPos.y}px` }}
                >
                  <div className="relative flex flex-col items-center">
                    {/* Live label */}
                    <div className="absolute -top-7 whitespace-nowrap rounded-md bg-black/90 px-2 py-0.5 text-[9px] font-bold text-white shadow-xl ring-1 ring-white/10 group-hover:bg-indigo-600 transition">
                      {isCommuting ? (
                        <span className="flex items-center gap-1 text-amber-300">
                          <Car className="h-3 w-3 animate-bounce" />
                          {emp.nickname} ({emp.shift.commuteProgress}%)
                        </span>
                      ) : emp.shift.locationStatus === "AT_OFFICE" ? (
                        <span className="text-emerald-400">🏢 {emp.nickname} (Di Kantor)</span>
                      ) : (
                        <span className="text-zinc-300">🏠 {emp.nickname} (Di Rumah)</span>
                      )}
                    </div>

                    {/* Avatar Marker with Vehicle badge */}
                    <div className="relative h-10 w-10 rounded-full border-2 border-indigo-400 bg-zinc-900 shadow-xl overflow-hidden ring-2 ring-black">
                      <img
                        src={emp.avatarUrl}
                        alt={emp.nickname}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    {/* Small vehicle badge if commuting */}
                    {isCommuting && (
                      <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-black shadow">
                        <Car className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* Floating Quick Action: "Masuk ke Denah Kantor" banner button */}
        <div className="absolute bottom-5 right-5 z-30">
          <button
            type="button"
            onClick={onEnterOffice}
            className="flex items-center gap-2.5 rounded-xl border border-indigo-500/40 bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-xl shadow-indigo-950/60 transition hover:from-indigo-500 hover:to-violet-500 hover:scale-105 active:scale-95"
          >
            <Building2 className="h-4 w-4" />
            <span>Masuk ke Denah Kantor 3D</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Floating Legend / Stats */}
        <div className="absolute bottom-5 left-5 z-30 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-black/80 px-3.5 py-2 backdrop-blur-md text-[11px]">
          <div className="flex items-center gap-1.5 text-zinc-300 font-medium">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{atOfficeCount} di Kantor</span>
          </div>
          <span className="text-zinc-600">•</span>
          <div className="flex items-center gap-1.5 text-amber-300 font-medium">
            <Car className="h-3.5 w-3.5" />
            <span>
              {
                employees.filter((e) =>
                  e.shift?.locationStatus.includes("COMMUTING")
                ).length
              }{" "}
              Perjalanan
            </span>
          </div>
          <span className="text-zinc-600">•</span>
          <div className="flex items-center gap-1.5 text-zinc-400">
            <Home className="h-3.5 w-3.5" />
            <span>
              {
                employees.filter(
                  (e) => e.shift?.locationStatus === "AT_HOME"
                ).length
              }{" "}
              di Rumah
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Map standard percentage coordinate (0-100) to our 1200x800 SVG canvas
function getMapCoords(xPercent: number, yPercent: number): { x: number; y: number } {
  // Center is HQ around x: 600, y: 400
  // Stretch percentages across 1200 x 800 with padding
  const paddingX = 120;
  const paddingY = 90;
  const usableWidth = 1200 - paddingX * 2;
  const usableHeight = 800 - paddingY * 2;

  return {
    x: Math.round(paddingX + (xPercent / 100) * usableWidth),
    y: Math.round(paddingY + (yPercent / 100) * usableHeight),
  };
}
