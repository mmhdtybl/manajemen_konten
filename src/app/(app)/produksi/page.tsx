"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  CheckSquare,
  FileText,
  Star,
  TrendingUp,
  Search,
  Package,
  Store,
  Clock,
  Users,
  Video,
  Sparkles,
  Plus,
  Table2,
  FileSpreadsheet,
  ArrowRight,
  CheckCircle2,
  Eye,
} from "lucide-react";

type SubPage =
  | "DASHBOARD_PRODUKSI"
  | "TASK_POOL"
  | "TASK_SAYA"
  | "BUAT_REQUEST"
  | "DETAIL_REQUEST";

interface TaskItem {
  id: string;
  concept: string;
  stage: "Editing" | "Take Video" | "Review" | "Drafting";
  type: string;
  product: string;
  store: string;
  platform: "TikTok" | "Shopee" | "Instagram";
  deadline: string;
  requester: string;
  points: number;
  takenByMe: boolean;
  completed?: boolean;
  briefNotes: string;
}

const INITIAL_TASKS: TaskItem[] = [
  {
    id: "tsk_1",
    concept: "Cara cek kaki sebelum tidur untuk penderita diabetes",
    stage: "Editing",
    type: "Video Standard Editing",
    product: "GlucoCare Glucometer Kit",
    store: "GlucoCare Official",
    platform: "TikTok",
    deadline: "30 Nov 2026",
    requester: "Sari Wulandari",
    points: 120,
    takenByMe: true,
    briefNotes:
      "Hook 3 detik pertama tunjukkan gejala kesemutan pada kaki di malam hari. Lanjutkan dengan edukasi pemeriksaan rutin dan demo pemakaian GlucoCare Kit.",
  },
  {
    id: "tsk_2",
    concept: "3 Tanda Gula Darah Tinggi yang Sering Diabaikan di Pagi Hari",
    stage: "Take Video",
    type: "Video UGC Creator",
    product: "GlucoCare Strip Refill 50s",
    store: "Helmanto Diabetes Store",
    platform: "Shopee",
    deadline: "02 Des 2026",
    requester: "Budi Santoso",
    points: 150,
    takenByMe: true,
    briefNotes:
      "Gunakan gaya bicara santai seperti bercerita ke teman. Sorot kemasan strip refill yang higienis dan akurat.",
  },
  {
    id: "tsk_3",
    concept: "Unboxing & Test Akurasi Alat Cek Gula Darah 5 Detik",
    stage: "Drafting",
    type: "Video Motion & Subtitle",
    product: "GlucoCare Glucometer Kit",
    store: "Toko Utama",
    platform: "TikTok",
    deadline: "04 Des 2026",
    requester: "Citra Lestari",
    points: 100,
    takenByMe: false,
    briefNotes:
      "Tampilkan timer 5 detik di layar saat darah diteteskan ke strip untuk membuktikan kecepatan baca alat.",
  },
  {
    id: "tsk_4",
    concept: "Testimoni Ibu Hamil Cek Gula Darah Mandiri Tanpa Sakit",
    stage: "Take Video",
    type: "Video Standard Editing",
    product: "Lancing Device Painless Pro",
    store: "Apotek Sehat",
    platform: "Shopee",
    deadline: "05 Des 2026",
    requester: "Dewi Anggraini",
    points: 140,
    takenByMe: false,
    briefNotes:
      "Fokus pada jarum halus dengan pengaturan kedalaman 5 level sehingga tidak terasa perih di jari.",
  },
];

export default function ProduksiMenuKontenPage() {
  const [activeSubPage, setActiveSubPage] =
    useState<SubPage>("DASHBOARD_PRODUKSI");
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASKS);
  const [selectedTask, setSelectedTask] = useState<TaskItem>(INITIAL_TASKS[0]);
  const [searchPool, setSearchPool] = useState("");
  const [storeFilter, setStoreFilter] = useState("");
  const [platformFilter, setPlatformFilter] = useState("");

  // Buat Request Form State
  const [requestTab, setRequestTab] = useState<"SATU" | "TABEL" | "IMPORT">(
    "SATU"
  );
  const [fastTrackDirect, setFastTrackDirect] = useState(false);
  const [reqConcept, setReqConcept] = useState("");
  const [reqProduct, setReqProduct] = useState("GlucoCare Glucometer Kit");
  const [reqStore, setReqStore] = useState("GlucoCare Official");
  const [reqPlatform, setReqPlatform] = useState<"TikTok" | "Shopee">("TikTok");
  const [reqBrief, setReqBrief] = useState("");

  const myActiveTasks = tasks.filter((t) => t.takenByMe && !t.completed);
  const poolTasks = tasks.filter((t) => {
    if (t.takenByMe) return false;
    if (storeFilter && t.store !== storeFilter) return false;
    if (platformFilter && t.platform !== platformFilter) return false;
    if (
      searchPool &&
      !t.concept.toLowerCase().includes(searchPool.toLowerCase()) &&
      !t.product.toLowerCase().includes(searchPool.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  function handleClaimTask(task: TaskItem) {
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, takenByMe: true } : t))
    );
    toast.success(`Task "${task.concept}" berhasil diambil ke Task Saya!`);
  }

  function handleCompleteTask(task: TaskItem) {
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, completed: true } : t))
    );
    toast.success(`Task "${task.concept}" ditandai selesai (+${task.points} poin)!`);
  }

  function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqConcept.trim()) {
      toast.error("Konsep / Judul request wajib diisi");
      return;
    }
    const newTask: TaskItem = {
      id: `tsk_${Date.now()}`,
      concept: reqConcept,
      stage: "Editing",
      type: "Video Standard Editing",
      product: reqProduct,
      store: reqStore,
      platform: reqPlatform,
      deadline: "10 Des 2026",
      requester: "Han (Anda)",
      points: 130,
      takenByMe: false,
      briefNotes: reqBrief || "Ikuti SOP visual brand & tambahkan CTA keranjang.",
    };
    setTasks((prev) => [newTask, ...prev]);
    setReqConcept("");
    setReqBrief("");
    toast.success(
      fastTrackDirect
        ? "Request Fast-Track langsung didaftarkan ke antrean Repliz / Content Storage!"
        : "Request konten baru berhasil ditambahkan ke Task Pool!"
    );
    setActiveSubPage("TASK_POOL");
  }

  const NAV_TABS: { id: SubPage; label: string }[] = [
    { id: "DASHBOARD_PRODUKSI", label: "Dashboard Produksi" },
    { id: "TASK_POOL", label: `Task Pool (${poolTasks.length})` },
    { id: "TASK_SAYA", label: `Task Saya (${myActiveTasks.length})` },
    { id: "BUAT_REQUEST", label: "+ Buat Request" },
    { id: "DETAIL_REQUEST", label: "Detail Request" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header & Conversion Notice */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
            Menu Konten (Next.js App Router)
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Produksi Konten & Task Pool
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Halaman hasil konversi Next.js dari{" "}
            <code className="text-indigo-300">D:\menu_konten</code> (Produksi,
            Task Pool, Task Saya, Buat Request, & Detail Request) yang
            terintegrasi dengan AI Briefs & Storage.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/briefs"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Otomatisasi dengan AI Brief</span>
          </Link>
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/[0.08] bg-[#111113] p-2">
        {NAV_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveSubPage(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeSubPage === t.id
                ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow"
                : "text-zinc-400 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. DASHBOARD PRODUKSI (produksi.html) */}
      {activeSubPage === "DASHBOARD_PRODUKSI" && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-2xl bg-gradient-to-br from-blue-500 via-blue-600 to-blue-700 p-5 text-white shadow-lg">
              <CheckSquare className="mb-2 h-5 w-5 opacity-85" />
              <p className="text-3xl font-bold tabular-nums">
                {myActiveTasks.length}
              </p>
              <p className="mt-1 text-xs font-semibold">Task Aktif</p>
              <p className="text-[11px] opacity-75">sedang dikerjakan</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-emerald-700 p-5 text-white shadow-lg">
              <FileText className="mb-2 h-5 w-5 opacity-85" />
              <p className="text-3xl font-bold tabular-nums">24</p>
              <p className="mt-1 text-xs font-semibold">Selesai Bulan Ini</p>
              <p className="text-[11px] opacity-75">tahapan selesai</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-orange-600 p-5 text-white shadow-lg">
              <Star className="mb-2 h-5 w-5 opacity-85" />
              <p className="text-3xl font-bold tabular-nums">1.250</p>
              <p className="mt-1 text-xs font-semibold">Poin Bulan Ini</p>
              <p className="text-[11px] opacity-75">poin dikumpulkan</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-violet-500 via-purple-600 to-indigo-700 p-5 text-white shadow-lg">
              <TrendingUp className="mb-2 h-5 w-5 opacity-85" />
              <p className="text-3xl font-bold tabular-nums">18.940</p>
              <p className="mt-1 text-xs font-semibold">Total Poin</p>
              <p className="text-[11px] opacity-75">peringkat #2</p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#111113] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                Task Sedang Dikerjakan
              </h2>
              <button
                type="button"
                onClick={() => setActiveSubPage("TASK_SAYA")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:underline"
              >
                Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {myActiveTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.08] border-l-4 border-l-indigo-500 bg-[#09090B] p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                        {task.stage}
                      </span>
                      <span className="text-xs text-zinc-400">{task.type}</span>
                      <span className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] text-zinc-300">
                        {task.platform}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-white">
                      {task.concept}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTask(task);
                        setActiveSubPage("DETAIL_REQUEST");
                      }}
                      className="rounded-xl border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/5"
                    >
                      Detail Brief
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCompleteTask(task)}
                      className="rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30"
                    >
                      Selesaikan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* 2. TASK POOL (task-pool.html) */}
      {activeSubPage === "TASK_POOL" && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="grid gap-3 rounded-2xl border border-white/[0.08] bg-[#111113] p-4 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={searchPool}
                onChange={(e) => setSearchPool(e.target.value)}
                placeholder="Cari konsep, produk, toko..."
                className="w-full rounded-xl border border-white/10 bg-[#09090B] py-2 pl-9 pr-3 text-xs text-white"
              />
            </div>

            <select
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-white"
            >
              <option value="">Semua Toko</option>
              <option value="Toko Utama">Toko Utama</option>
              <option value="GlucoCare Official">GlucoCare Official</option>
              <option value="Helmanto Diabetes Store">
                Helmanto Diabetes Store
              </option>
              <option value="Apotek Sehat">Apotek Sehat</option>
            </select>

            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-white"
            >
              <option value="">Semua Platform</option>
              <option value="TikTok">TikTok</option>
              <option value="Shopee">Shopee</option>
            </select>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {poolTasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111113] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold text-indigo-300">
                        {task.stage}
                      </span>
                      <span className="rounded-md bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-zinc-300">
                        {task.platform}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-amber-400 tabular-nums">
                      +{task.points} Poin
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-white">
                    {task.concept}
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400">{task.briefNotes}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Package className="h-3.5 w-3.5 text-indigo-400" />
                      {task.product}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Store className="h-3.5 w-3.5 text-violet-400" />
                      {task.store}
                    </span>
                    <span className="inline-flex items-center gap-1 text-rose-400">
                      <Clock className="h-3.5 w-3.5" />
                      {task.deadline}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-3">
                  <span className="text-[11px] text-zinc-500">
                    Pemohon: {task.requester}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTask(task);
                        setActiveSubPage("DETAIL_REQUEST");
                      }}
                      className="rounded-xl border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/5"
                    >
                      Lihat Detail
                    </button>
                    <button
                      type="button"
                      onClick={() => handleClaimTask(task)}
                      className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Ambil Tugas
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* 3. TASK SAYA (task-saya.html) */}
      {activeSubPage === "TASK_SAYA" && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {myActiveTasks.map((task) => (
            <div
              key={task.id}
              className="rounded-2xl border border-white/[0.08] border-l-4 border-l-indigo-500 bg-[#111113] p-5"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                      {task.stage}
                    </span>
                    <span className="rounded-md bg-white/5 px-2.5 py-0.5 text-xs text-zinc-300">
                      {task.type}
                    </span>
                    <span className="rounded-md bg-cyan-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-300">
                      {task.platform}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white">
                    {task.concept}
                  </h3>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                    <span className="flex items-center gap-1">
                      <Package className="h-3.5 w-3.5" /> {task.product}
                    </span>
                    <span className="flex items-center gap-1">
                      <Store className="h-3.5 w-3.5" /> {task.store}
                    </span>
                    <span className="flex items-center gap-1 text-rose-400">
                      <Clock className="h-3.5 w-3.5" /> {task.deadline}
                    </span>
                    <span>Dari: {task.requester}</span>
                  </div>

                  {/* Undang Helper */}
                  <div className="pt-2">
                    <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#09090B] px-3 py-1.5">
                      <Users className="h-3.5 w-3.5 text-zinc-400" />
                      <select
                        onChange={(e) => {
                          if (e.target.value) {
                            toast.success(
                              `Helper ${e.target.value} berhasil diundang ke task ini!`
                            );
                          }
                        }}
                        className="bg-transparent text-xs text-zinc-300 focus:outline-none"
                      >
                        <option value="">Undang Helper (opsional)</option>
                        <option value="Budi Santoso">Budi Santoso</option>
                        <option value="Citra Lestari">Citra Lestari</option>
                        <option value="Dewi Anggraini">Dewi Anggraini</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTask(task);
                      setActiveSubPage("DETAIL_REQUEST");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/5"
                  >
                    <Eye className="h-3.5 w-3.5" /> Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCompleteTask(task)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Selesai & Upload
                  </button>
                </div>
              </div>
            </div>
          ))}
        </motion.div>
      )}

      {/* 4. BUAT REQUEST KONTEN (buat-request.html) */}
      {activeSubPage === "BUAT_REQUEST" && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-white/[0.08] bg-[#111113] p-6"
        >
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-white">
                Buat Request Konten Baru
              </h2>
              <p className="text-xs text-zinc-400">
                Isi detail briefing konten satu-satu, tabel, atau gunakan
                Fast-Track Publish langsung ke Repliz.
              </p>
            </div>

            <div className="flex gap-1 rounded-xl border border-white/10 bg-[#09090B] p-1">
              <button
                type="button"
                onClick={() => setRequestTab("SATU")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  requestTab === "SATU"
                    ? "bg-indigo-500 text-white"
                    : "text-zinc-400"
                }`}
              >
                <Plus className="h-3.5 w-3.5" /> Satu-satu
              </button>
              <button
                type="button"
                onClick={() => setRequestTab("TABEL")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  requestTab === "TABEL"
                    ? "bg-indigo-500 text-white"
                    : "text-zinc-400"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" /> Tabel
              </button>
              <button
                type="button"
                onClick={() => setRequestTab("IMPORT")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  requestTab === "IMPORT"
                    ? "bg-indigo-500 text-white"
                    : "text-zinc-400"
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Import Excel
              </button>
            </div>
          </div>

          {/* DirectScheduleToggleBanner */}
          <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-indigo-500/30 bg-gradient-to-r from-indigo-500/15 via-[#09090B] to-violet-500/10 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-indigo-500/20 p-2.5 text-indigo-300">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">
                    Materi Konten Sudah Siap? (Langsung Jadwalkan)
                  </span>
                  <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-300">
                    ⚡ Fast-Track Publish
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  Lewati alur produksi & antrean approval — unggah video jadi,
                  pilih akun sosmed & waktu tayang, sistem langsung
                  mendaftarkannya ke TikTok / Shopee via Repliz.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFastTrackDirect((v) => !v)}
              className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                fastTrackDirect
                  ? "bg-emerald-500 text-zinc-950"
                  : "border border-white/15 bg-white/5 text-zinc-200"
              }`}
            >
              {fastTrackDirect ? "Fast-Track: AKTIF" : "Aktifkan Fast-Track"}
            </button>
          </div>

          <form onSubmit={handleCreateRequest} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300">
                  Produk
                </label>
                <input
                  type="text"
                  value={reqProduct}
                  onChange={(e) => setReqProduct(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300">
                  Toko
                </label>
                <select
                  value={reqStore}
                  onChange={(e) => setReqStore(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-white"
                >
                  <option>GlucoCare Official</option>
                  <option>Toko Utama</option>
                  <option>Helmanto Diabetes Store</option>
                  <option>Apotek Sehat</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300">
                  Platform Tujuan
                </label>
                <select
                  value={reqPlatform}
                  onChange={(e) =>
                    setReqPlatform(e.target.value as "TikTok" | "Shopee")
                  }
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-white"
                >
                  <option value="TikTok">TikTok</option>
                  <option value="Shopee">Shopee Video</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300">
                Konsep / Judul Konten
              </label>
              <input
                type="text"
                required
                value={reqConcept}
                onChange={(e) => setReqConcept(e.target.value)}
                placeholder="Contoh: Cara cek kaki sebelum tidur untuk penderita diabetes"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300">
                Briefing & Script Lengkap
              </label>
              <textarea
                rows={4}
                value={reqBrief}
                onChange={(e) => setReqBrief(e.target.value)}
                placeholder="Jelaskan hook 3 detik pertama, alur pengambilan gambar, dan CTA produk..."
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] p-3.5 text-sm text-white"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25"
              >
                <Video className="h-4 w-4" />
                <span>Simpan Request Konten</span>
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* 5. DETAIL REQUEST (detail-request.html) */}
      {activeSubPage === "DETAIL_REQUEST" && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid gap-6 lg:grid-cols-3"
        >
          <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111113] p-6 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                {selectedTask.stage}
              </span>
              <span className="rounded-md bg-white/5 px-2.5 py-0.5 text-xs text-zinc-300">
                {selectedTask.type}
              </span>
              <span className="rounded-md bg-cyan-500/15 px-2.5 py-0.5 text-xs font-bold text-cyan-300">
                {selectedTask.platform}
              </span>
            </div>

            <h2 className="text-xl font-bold text-white">
              {selectedTask.concept}
            </h2>

            <div className="grid grid-cols-2 gap-4 rounded-xl border border-white/[0.06] bg-[#09090B] p-4 text-xs sm:grid-cols-4">
              <div>
                <p className="text-zinc-500">Produk</p>
                <p className="mt-1 font-semibold text-white">
                  {selectedTask.product}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Toko</p>
                <p className="mt-1 font-semibold text-white">
                  {selectedTask.store}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Tenggat</p>
                <p className="mt-1 font-semibold text-rose-400">
                  {selectedTask.deadline}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Pemohon</p>
                <p className="mt-1 font-semibold text-white">
                  {selectedTask.requester}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Catatan Brief & Storyboard
              </h3>
              <p className="mt-2 rounded-xl border border-white/[0.06] bg-[#09090B] p-4 text-sm leading-relaxed text-zinc-200">
                {selectedTask.briefNotes}
              </p>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111113] p-6">
            <h3 className="text-sm font-bold text-white">
              Konversi ke AI Video Generator
            </h3>
            <p className="text-xs text-zinc-400">
              Ubah request konten manual ini menjadi AI Brief Template agar
              diproduksi otomatis 1–3 video setiap 6 jam.
            </p>
            <Link
              href="/briefs?new=1"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20"
            >
              <Sparkles className="h-4 w-4" />
              <span>Buka di AI Brief Studio</span>
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
