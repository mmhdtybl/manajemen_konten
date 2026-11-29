"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { synthesizeAndUploadMotionVideo } from "@/lib/client-video-renderer";
import {
  Sparkles,
  Plus,
  Play,
  Trash2,
  Edit3,
  Clock,
  Image as ImageIcon,
  UploadCloud,
  X,
  RefreshCw,
  CheckCircle2,
  PauseCircle,
  Film,
  Settings2,
} from "lucide-react";

interface BriefTemplate {
  id: string;
  title: string;
  promptTemplate: string;
  referenceImages: string[];
  videosPerRun: number;
  intervalHours: number;
  isActive: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  createdAt: string;
  _count?: { contentItems: number };
}

function BriefsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [briefs, setBriefs] = useState<BriefTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [aiEngineInfo, setAiEngineInfo] = useState<{
    provider: string;
    model: string;
    hasApiKey: boolean;
  } | null>(null);

  // Modal Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBrief, setEditingBrief] = useState<BriefTemplate | null>(null);
  const [title, setTitle] = useState("");
  const [promptTemplate, setPromptTemplate] = useState("");
  const [videosPerRun, setVideosPerRun] = useState<number>(2);
  const [intervalHours, setIntervalHours] = useState<number>(6);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [uploadingRefs, setUploadingRefs] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const fetchBriefs = useCallback(async () => {
    try {
      const [res, aiRes] = await Promise.all([
        fetch("/api/briefs"),
        fetch("/api/ai-settings"),
      ]);
      const data = await res.json();
      setBriefs(data.briefs || []);
      if (aiRes.ok) {
        const aiData = await aiRes.json();
        if (aiData.settings) {
          setAiEngineInfo({
            provider: aiData.settings.provider,
            model: aiData.settings.model,
            hasApiKey: aiData.settings.hasApiKey,
          });
        }
      }
    } catch {
      toast.error("Gagal memuat daftar AI Brief");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBriefs();
  }, [fetchBriefs]);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      openCreateModal();
    }
  }, [searchParams]);

  function openCreateModal() {
    setEditingBrief(null);
    setTitle("");
    setPromptTemplate("");
    setVideosPerRun(2);
    setIntervalHours(6);
    setIsActive(true);
    setReferenceImages([]);
    setModalOpen(true);
  }

  function openEditModal(brief: BriefTemplate) {
    setEditingBrief(brief);
    setTitle(brief.title);
    setPromptTemplate(brief.promptTemplate);
    setVideosPerRun(brief.videosPerRun);
    setIntervalHours(brief.intervalHours);
    setIsActive(brief.isActive);
    setReferenceImages(
      Array.isArray(brief.referenceImages) ? brief.referenceImages : []
    );
    setModalOpen(true);
  }

  async function handleFilesUpload(files: FileList | File[]) {
    const fileArray = Array.from(files);
    if (!fileArray.length) return;

    setUploadingRefs(true);
    const toastId = toast.loading(
      `Mengunggah ${fileArray.length} foto referensi ke Supabase Storage...`
    );
    try {
      const formData = new FormData();
      formData.append("type", "reference");
      fileArray.forEach((f) => formData.append("files", f));

      const res = await fetch("/api/storage/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah foto");

      setReferenceImages((prev) => [...prev, ...(data.urls || [])]);
      toast.success("Foto referensi berhasil ditambahkan!", { id: toastId });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengunggah foto referensi",
        { id: toastId }
      );
    } finally {
      setUploadingRefs(false);
    }
  }

  async function handleSaveBrief(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3 || promptTemplate.trim().length < 10) {
      toast.error("Judul (min 3 kar) dan Prompt Template (min 10 kar) wajib diisi");
      return;
    }

    setSaving(true);
    try {
      if (editingBrief) {
        const res = await fetch("/api/briefs", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingBrief.id,
            title,
            promptTemplate,
            referenceImages,
            videosPerRun,
            intervalHours,
            isActive,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal memperbarui brief");
        toast.success("Brief Template berhasil diperbarui!");
      } else {
        const res = await fetch("/api/briefs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            promptTemplate,
            referenceImages,
            videosPerRun,
            intervalHours,
            isActive,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal membuat brief");
        toast.success("Brief Template baru berhasil disimpan!");
      }
      setModalOpen(false);
      await fetchBriefs();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(brief: BriefTemplate) {
    const nextState = !brief.isActive;
    try {
      const res = await fetch("/api/briefs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: brief.id, isActive: nextState }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status brief");

      setBriefs((prev) =>
        prev.map((b) => (b.id === brief.id ? { ...b, isActive: nextState } : b))
      );
      toast.success(
        nextState
          ? `Brief "${brief.title}" diaktifkan (Jadwal 6 jam berjalan)`
          : `Brief "${brief.title}" dijeda`
      );
    } catch {
      toast.error("Gagal mengubah status aktif");
    }
  }

  async function handleGenerateNow(brief: BriefTemplate) {
    if (!brief.referenceImages || brief.referenceImages.length === 0) {
      toast.error("Brief belum punya foto referensi. Edit brief lalu unggah foto produk/model.");
      return;
    }

    setGeneratingId(brief.id);
    const toastId = toast.loading(
      `AI sedang memproses ${brief.videosPerRun} video 9:16 dari "${brief.title}"...`
    );
    try {
      const res = await fetch("/api/briefs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: brief.id, action: "GENERATE_NOW" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal generate video");

      const createdItems = Array.isArray(data.items) ? data.items : [];
      const refs = Array.isArray(brief.referenceImages)
        ? brief.referenceImages
        : [];

      // Jika menggunakan Built-in Motion atau fallback dan brief memiliki foto referensi,
      // sintesis file video 9:16 (.webm/.mp4) asli dari foto referensi tersebut!
      if (data.needsClientMotionRender && refs.length > 0 && createdItems.length > 0) {
        toast.loading(
          `Merender gerakan video 9:16 dari ${refs.length} foto referensi Anda...`,
          { id: toastId }
        );
        for (let i = 0; i < createdItems.length; i++) {
          const item = createdItems[i];
          const itemRefs =
            Array.isArray(item.referenceImages) &&
            item.referenceImages.length > 0
              ? item.referenceImages
              : refs;
          await synthesizeAndUploadMotionVideo({
            contentItemId: item.id,
            title: item.title || brief.title,
            promptTemplate: brief.promptTemplate,
            referenceImages: itemRefs,
            variationIndex: i,
          });
        }
      }

      toast.success(
        `${data.generatedCount} video 9:16 berhasil di-generate! Membuka Content Storage...`,
        { id: toastId }
      );
      await fetchBriefs();
      router.push("/storage");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memicu generasi AI",
        { id: toastId }
      );
    } finally {
      setGeneratingId(null);
    }
  }

  async function handleDeleteBrief(brief: BriefTemplate) {
    try {
      const res = await fetch(`/api/briefs?id=${brief.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus brief");
      setBriefs((prev) => prev.filter((b) => b.id !== brief.id));
      toast.success(`Brief "${brief.title}" telah dihapus`);
    } catch {
      toast.error("Gagal menghapus brief");
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            AI Brief & Prompt Templates
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Atur instruksi gaya video, unggah foto referensi produk/model, dan
            jadwalkan pembuatan otomatis 1–3 video setiap 6 jam.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/integrations"
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-2.5 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-500/20"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>
              Engine:{" "}
              {aiEngineInfo?.provider === "GEMINI_VEO"
                ? "Google Gemini / Veo"
                : aiEngineInfo?.provider === "FAL_AI"
                ? "Fal.ai (Kling / Wan)"
                : aiEngineInfo?.provider === "REPLICATE"
                ? "Replicate Video"
                : "Built-in 9:16 Motion"}
            </span>
          </Link>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-400 hover:to-violet-400"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Brief Baru</span>
          </button>
        </div>
      </div>

      {/* Brief Cards Grid */}
      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-2xl border border-white/[0.08] bg-[#111113] p-5"
            />
          ))}
        </div>
      ) : briefs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#111113] py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-bold text-white">
            Belum Ada AI Brief Template
          </h3>
          <p className="mt-1 max-w-md text-xs text-zinc-400">
            Buat brief pertama Anda dengan prompt dan foto referensi produk agar
            AI dapat memproduksi video secara otomatis setiap 6 jam.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Brief Sekarang</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {briefs.map((brief) => {
            const refs = Array.isArray(brief.referenceImages)
              ? brief.referenceImages
              : [];
            const isGenerating = generatingId === brief.id;

            return (
              <motion.div
                key={brief.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                  brief.isActive
                    ? "border-white/[0.1] bg-[#111113] hover:border-indigo-500/40"
                    : "border-white/[0.05] bg-[#111113]/60 opacity-75"
                }`}
              >
                <div className="space-y-4">
                  {/* Top Bar: Schedule Badge & Active Toggle */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-300 tabular-nums">
                      <Clock className="h-3 w-3" />
                      {brief.videosPerRun} Video / {brief.intervalHours} Jam
                    </span>

                    <button
                      type="button"
                      onClick={() => handleToggleActive(brief)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        brief.isActive
                          ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                          : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {brief.isActive ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Active
                        </>
                      ) : (
                        <>
                          <PauseCircle className="h-3 w-3" /> Paused
                        </>
                      )}
                    </button>
                  </div>

                  {/* Title & Prompt Preview */}
                  <div>
                    <h3 className="line-clamp-1 text-base font-bold text-white">
                      {brief.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 rounded-xl border border-white/[0.05] bg-black/30 p-3 text-xs leading-relaxed text-zinc-400">
                      {brief.promptTemplate}
                    </p>
                  </div>

                  {/* Reference Images Thumbnail Stack */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {refs.length > 0 ? (
                        <div className="flex -space-x-2 overflow-hidden">
                          {refs.slice(0, 4).map((url, idx) => (
                            <img
                              key={idx}
                              src={url}
                              alt="Ref"
                              className="h-9 w-9 rounded-lg border-2 border-[#111113] object-cover"
                            />
                          ))}
                          {refs.length > 4 && (
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[#111113] bg-zinc-800 text-[10px] font-bold text-zinc-300">
                              +{refs.length - 4}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                          <ImageIcon className="h-3.5 w-3.5" /> Tanpa foto
                          referensi
                        </span>
                      )}
                      {refs.length > 0 && (
                        <span className="text-[11px] text-zinc-400">
                          {refs.length} foto referensi
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs text-zinc-400 tabular-nums">
                      <Film className="h-3.5 w-3.5 text-indigo-400" />
                      {brief._count?.contentItems ?? 0} video
                    </span>
                  </div>
                </div>

                {/* Card Footer: Generate Now + Edit/Delete */}
                <div className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-4">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
                    <span>
                      Last:{" "}
                      {brief.lastRunAt
                        ? new Date(brief.lastRunAt).toLocaleTimeString(
                            "id-ID",
                            { hour: "2-digit", minute: "2-digit" }
                          )
                        : "Belum pernah"}
                    </span>
                    <span>
                      Next:{" "}
                      {brief.isActive && brief.nextRunAt
                        ? new Date(brief.nextRunAt).toLocaleTimeString(
                            "id-ID",
                            { hour: "2-digit", minute: "2-digit" }
                          )
                        : "Dijeda"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerateNow(brief)}
                      disabled={isGenerating}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:from-indigo-400 hover:to-violet-400 disabled:opacity-50"
                    >
                      {isGenerating ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          <span>Generating...</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Generate Now ({brief.videosPerRun})</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(brief)}
                      title="Edit Brief"
                      className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteBrief(brief)}
                      title="Hapus Brief"
                      className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-zinc-400 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal Create / Edit Brief */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#111113] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {editingBrief
                      ? "Edit AI Brief Template"
                      : "Buat AI Brief Template Baru"}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Konfigurasi prompt, foto referensi, dan kuota video otomatis
                    setiap 6 jam.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveBrief} className="mt-5 space-y-5">
                {/* Title */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Judul Brief / Kampanye Produk
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: GlucoCare Kit — Edukasi Cek Gula Darah & Soft Selling"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {/* Prompt Template */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-zinc-300">
                      AI Video Prompt & Gaya Visual (9:16)
                    </label>
                    <span className="text-[11px] text-indigo-400">
                      Mendukung instruksi hook, lighting, & CTA
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={promptTemplate}
                    onChange={(e) => setPromptTemplate(e.target.value)}
                    placeholder="Tuliskan instruksi lengkap: gaya UGC / cinematic, hook 3 detik pertama, tampilan produk dari foto referensi, hingga call-to-action keranjang kuning/oren..."
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] p-3.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {/* Segmented Control: Videos Per Run (1, 2, or 3) per 6 Hours */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300">
                      Jumlah Video per Siklus (6 Jam)
                    </label>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#09090B] p-1">
                      {[1, 2, 3].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setVideosPerRun(num)}
                          className={`rounded-lg py-2 text-xs font-semibold transition tabular-nums ${
                            videosPerRun === num
                              ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow"
                              : "text-zinc-400 hover:text-white"
                          }`}
                        >
                          {num} Video
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300">
                      Status Jadwal Otomatis
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsActive((v) => !v)}
                      className={`mt-1.5 flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                        isActive
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                          : "border-white/10 bg-[#09090B] text-zinc-400"
                      }`}
                    >
                      <span>
                        {isActive
                          ? "Aktif (Berjalan tiap 6 jam)"
                          : "Dijeda (Hanya manual)"}
                      </span>
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          isActive ? "bg-emerald-400" : "bg-zinc-600"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Drag & Drop Reference Images (Supabase Storage) */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Foto Referensi Produk / Model / Lokasi (Supabase Storage)
                  </label>

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      if (e.dataTransfer.files) {
                        handleFilesUpload(e.dataTransfer.files);
                      }
                    }}
                    className={`mt-1.5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
                      dragOver
                        ? "border-indigo-400 bg-indigo-500/10"
                        : "border-white/15 bg-[#09090B] hover:border-indigo-500/40"
                    }`}
                  >
                    <UploadCloud className="h-7 w-7 text-indigo-400" />
                    <p className="mt-2 text-xs font-medium text-zinc-200">
                      Drag & drop foto referensi di sini, atau{" "}
                      <label className="cursor-pointer font-semibold text-indigo-400 underline">
                        pilih file
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) =>
                            e.target.files && handleFilesUpload(e.target.files)
                          }
                        />
                      </label>
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      PNG, JPG, WEBP — Mendukung multi-file untuk konsistensi
                      visual AI
                    </p>
                  </div>

                  {/* Preview Grid */}
                  {referenceImages.length > 0 && (
                    <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-5">
                      {referenceImages.map((url, idx) => (
                        <div
                          key={idx}
                          className="group relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-zinc-900"
                        >
                          <img
                            src={url}
                            alt={`Ref ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setReferenceImages((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="absolute right-1.5 top-1.5 rounded-full bg-black/80 p-1 text-white opacity-0 transition group-hover:opacity-100 hover:bg-red-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingRefs}
                    className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-400 hover:to-violet-400 disabled:opacity-50"
                  >
                    {saving
                      ? "Menyimpan..."
                      : editingBrief
                      ? "Simpan Perubahan"
                      : "Simpan Brief Template"}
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

export default function BriefsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl">
          <div className="h-72 animate-pulse rounded-2xl bg-[#111113]" />
        </div>
      }
    >
      <BriefsContent />
    </Suspense>
  );
}
