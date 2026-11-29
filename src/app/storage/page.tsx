"use client";

import React, {
  useEffect,
  useState,
  useCallback,
  useRef,
  Suspense,
} from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Film,
  Upload,
  Search,
  Play,
  Send,
  Edit3,
  Trash2,
  X,
  Check,
  Calendar,
  Sparkles,
  Volume2,
  Maximize2,
  RefreshCw,
  Download,
  HardDrive,
  ExternalLink,
} from "lucide-react";
import { synthesizeAndUploadMotionVideo } from "@/lib/client-video-renderer";
import { formatDriveStreamUrl, parseGoogleDriveFileId } from "@/lib/google-drive-url";

interface ContentItem {
  id: string;
  title: string;
  caption: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  referenceImages?: string[];
  source: "AI_GENERATED" | "MANUAL_UPLOAD";
  status: "PROCESSING" | "READY" | "SCHEDULED" | "PUBLISHED" | "FAILED";
  createdAt: string;
  briefTemplate?: { id: string; title: string } | null;
}

interface ConnectedAccount {
  id: string;
  accountName: string;
  platform: "TIKTOK" | "SHOPEE";
  provider: "REPLIZ" | "CUSTOM";
  isConnected: boolean;
}

type FilterTab =
  | "ALL"
  | "AI_GENERATED"
  | "MANUAL_UPLOAD"
  | "READY"
  | "PUBLISHED";

function VideoCard({
  item,
  onPublish,
  onEdit,
  onDelete,
  onFullscreen,
  onRenderFromRefs,
  renderingId,
}: {
  item: ContentItem;
  onPublish: (item: ContentItem) => void;
  onEdit: (item: ContentItem) => void;
  onDelete: (item: ContentItem) => void;
  onFullscreen: (item: ContentItem) => void;
  onRenderFromRefs: (item: ContentItem) => void;
  renderingId: string | null;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [videoFailed, setVideoFailed] = useState(false);

  const refs = Array.isArray(item.referenceImages) ? item.referenceImages : [];
  const isLegacyPlaceholder =
    item.videoUrl.includes("mixkit.co") ||
    (refs.length > 0 && item.videoUrl.includes("commondatastorage.googleapis.com"));
  const isRendering = renderingId === item.id;

  useEffect(() => {
    if (!hovering || refs.length <= 1 || !isLegacyPlaceholder) {
      setSlideIdx(0);
      return;
    }
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % refs.length);
    }, 1100);
    return () => clearInterval(timer);
  }, [hovering, refs.length, isLegacyPlaceholder]);

  function handleMouseEnter() {
    setHovering(true);
    if (videoRef.current && !isLegacyPlaceholder) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  }

  function handleMouseLeave() {
    setHovering(false);
    if (videoRef.current) {
      videoRef.current.pause();
    }
  }

  const activePoster =
    refs.length > 0 && isLegacyPlaceholder
      ? refs[slideIdx % refs.length]
      : item.thumbnailUrl;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113] transition hover:border-indigo-500/50"
    >
      {/* 9:16 Vertical Video Preview Container */}
      <div className="relative aspect-[9/16] w-full overflow-hidden bg-zinc-900">
        {activePoster && (!hovering || isLegacyPlaceholder) && (
          <img
            src={activePoster}
            alt={item.title}
            className={`h-full w-full object-cover transition duration-700 ${
              hovering ? "scale-110" : "group-hover:scale-105"
            }`}
          />
        )}

        {!isLegacyPlaceholder && !videoFailed && (
          <video
            ref={videoRef}
            src={
              parseGoogleDriveFileId(item.videoUrl)
                ? formatDriveStreamUrl(item.videoUrl)
                : item.videoUrl
            }
            poster={item.thumbnailUrl || undefined}
            muted
            loop
            playsInline
            preload="metadata"
            onError={() => setVideoFailed(true)}
            className={`h-full w-full object-cover transition-opacity duration-300 ${
              hovering || !item.thumbnailUrl ? "opacity-100" : "opacity-0"
            }`}
          />
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/30" />

        {/* Top Badges */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold backdrop-blur-md ${
              item.source === "AI_GENERATED"
                ? "bg-indigo-500/85 text-white shadow"
                : "bg-zinc-900/85 text-zinc-200 ring-1 ring-white/15"
            }`}
          >
            {item.source === "AI_GENERATED" ? (
              <>
                <Sparkles className="h-3 w-3" /> AI Generated
              </>
            ) : (
              "Manual Upload"
            )}
          </span>

          <span
            className={`rounded-lg px-2 py-0.5 text-[10px] font-bold backdrop-blur-md ${
              item.status === "PUBLISHED"
                ? "bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-500/40"
                : item.status === "SCHEDULED"
                ? "bg-amber-500/25 text-amber-300 ring-1 ring-amber-500/40"
                : item.status === "FAILED"
                ? "bg-red-500/25 text-red-300 ring-1 ring-red-500/40"
                : "bg-white/15 text-white"
            }`}
          >
            {item.status}
          </span>
        </div>

        {/* Fullscreen with Sound Button */}
        <button
          type="button"
          onClick={() => onFullscreen(item)}
          title="Putar Layar Penuh dengan Suara"
          className="absolute right-3 top-12 rounded-xl bg-black/60 p-2 text-white opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:bg-indigo-600"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>

        {/* Hover Play Indicator */}
        {hovering && (
          <div className="pointer-events-none absolute left-3 top-12 inline-flex items-center gap-1 rounded-lg bg-black/65 px-2 py-1 text-[10px] font-medium text-indigo-300 backdrop-blur-md">
            <Play className="h-2.5 w-2.5 fill-current" /> Previewing (Muted)
          </div>
        )}

        {/* Bottom Overlay Info & Actions */}
        <div className="absolute bottom-0 left-0 right-0 p-3.5">
          <h3 className="line-clamp-2 text-xs font-bold leading-snug text-white">
            {item.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-[11px] text-zinc-300/80">
            {item.caption || "Belum ada caption"}
          </p>

          {(isLegacyPlaceholder || videoFailed) && refs.length > 0 && (
            <button
              type="button"
              disabled={isRendering}
              onClick={() => onRenderFromRefs(item)}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/25 px-3 py-1.5 text-[11px] font-semibold text-indigo-200 backdrop-blur-md transition hover:bg-indigo-500/40 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${isRendering ? "animate-spin" : ""}`}
              />
              <span>
                {isRendering
                  ? "Merender Video 9:16..."
                  : `Render Video 9:16 (${refs.length} Foto)`}
              </span>
            </button>
          )}

          <div className="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onPublish(item)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:from-indigo-400 hover:to-violet-400"
            >
              <Send className="h-3 w-3" />
              <span>Publish</span>
            </button>

            {!isLegacyPlaceholder && (
              <a
                href={item.videoUrl}
                download
                target="_blank"
                rel="noreferrer"
                title="Download Video"
                className="rounded-xl bg-white/10 p-2 text-zinc-200 backdrop-blur-md transition hover:bg-white/20"
              >
                <Download className="h-3.5 w-3.5" />
              </a>
            )}

            <button
              type="button"
              onClick={() => onEdit(item)}
              title="Edit Judul & Caption"
              className="rounded-xl bg-white/10 p-2 text-zinc-200 backdrop-blur-md transition hover:bg-white/20"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDelete(item)}
              title="Hapus Video"
              className="rounded-xl bg-white/10 p-2 text-zinc-300 backdrop-blur-md transition hover:bg-red-500/30 hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function StorageContent() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<ContentItem[]>([]);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [driveStatus, setDriveStatus] = useState<{
    folderId: string;
    folderUrl: string;
    isConfigured: boolean;
    authMethod: string;
    serviceAccountEmail: string | null;
    connection: {
      success: boolean;
      message: string;
      folderName?: string;
    } | null;
  } | null>(null);

  // Upload Manual Modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploading, setUploading] = useState(false);

  // Edit Content Modal
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Fullscreen Player Modal
  const [fullscreenItem, setFullscreenItem] = useState<ContentItem | null>(
    null
  );
  const [renderingId, setRenderingId] = useState<string | null>(null);

  async function handleRenderFromRefs(item: ContentItem) {
    const refs = Array.isArray(item.referenceImages)
      ? item.referenceImages
      : [];
    if (refs.length === 0) {
      toast.error("Konten ini tidak memiliki foto referensi.");
      return;
    }

    setRenderingId(item.id);
    const toastId = toast.loading(
      `Merender video vertikal 9:16 dari ${refs.length} foto referensi "${item.title}"...`
    );
    try {
      const url = await synthesizeAndUploadMotionVideo({
        contentItemId: item.id,
        title: item.title,
        promptTemplate: item.caption || item.title,
        referenceImages: refs,
      });
      if (!url) throw new Error("Gagal merender video dari foto referensi");

      toast.success("Video 9:16 berhasil dirender & disimpan!", {
        id: toastId,
      });
      await loadStorageAndAccounts();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal merender video",
        { id: toastId }
      );
    } finally {
      setRenderingId(null);
    }
  }

  // Slide-over Publish Drawer (Repliz TikTok / Shopee)
  const [publishItem, setPublishItem] = useState<ContentItem | null>(null);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [publishTitle, setPublishTitle] = useState("");
  const [publishCaption, setPublishCaption] = useState("");
  const [scheduleMode, setScheduleMode] = useState<"NOW" | "LATER">("NOW");
  const [scheduledAt, setScheduledAt] = useState("");
  const [publishing, setPublishing] = useState(false);

  const loadStorageAndAccounts = useCallback(async () => {
    try {
      const [sRes, aRes, dRes] = await Promise.all([
        fetch("/api/storage"),
        fetch("/api/integrations"),
        fetch("/api/storage/drive"),
      ]);
      const [sData, aData, dData] = await Promise.all([
        sRes.json(),
        aRes.json(),
        dRes.json(),
      ]);
      setItems(sData.items || []);
      setDriveStatus(dData || null);
      const connectedList: ConnectedAccount[] = (aData.accounts || []).filter(
        (a: ConnectedAccount) => a.isConnected
      );
      setAccounts(connectedList);
    } catch {
      toast.error("Gagal memuat Content Storage");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStorageAndAccounts();
  }, [loadStorageAndAccounts]);

  function openPublishDrawer(item: ContentItem) {
    setPublishItem(item);
    setPublishTitle(item.title);
    setPublishCaption(item.caption);
    setScheduleMode("NOW");
    setScheduledAt("");
    if (accounts.length > 0) {
      setSelectedAccountIds([accounts[0].id]);
    } else {
      setSelectedAccountIds([]);
    }
  }

  useEffect(() => {
    if (searchParams.get("upload") === "1") {
      setUploadOpen(true);
    }
    const pubId = searchParams.get("publish");
    if (pubId && items.length > 0) {
      const found = items.find((i) => i.id === pubId);
      if (found) {
        setPublishItem(found);
        setPublishTitle(found.title);
        setPublishCaption(found.caption);
        setScheduleMode("NOW");
        setScheduledAt("");
        setSelectedAccountIds(accounts.length > 0 ? [accounts[0].id] : []);
      }
    }
  }, [searchParams, items, accounts]);

  function openEditModal(item: ContentItem) {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditCaption(item.caption);
  }

  async function handleManualUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setUploading(true);
    const toastId = toast.loading(
      driveStatus?.isConfigured
        ? "Mengunggah video ke folder Google Drive..."
        : "Mengunggah video & menyimpan ke ContentItem..."
    );

    try {
      const formData = new FormData();
      formData.append("type", "video");
      formData.append("title", uploadTitle || "Manual Video Upload");
      formData.append("caption", uploadCaption);
      if (uploadFile) {
        formData.append("file", uploadFile);
      }

      const res = await fetch("/api/storage/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah video");

      toast.success(
        data.storage === "google-drive"
          ? "Video tersimpan di folder Google Drive!"
          : "Video berhasil diunggah ke Content Storage!",
        { id: toastId }
      );
      setUploadOpen(false);
      setUploadFile(null);
      setUploadTitle("");
      setUploadCaption("");
      await loadStorageAndAccounts();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengunggah video",
        { id: toastId }
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    setSavingEdit(true);
    try {
      const res = await fetch("/api/storage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingItem.id,
          title: editTitle,
          caption: editCaption,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan perubahan");

      toast.success("Judul & caption konten berhasil diperbarui!");
      setEditingItem(null);
      await loadStorageAndAccounts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteItem(item: ContentItem) {
    try {
      const res = await fetch(`/api/storage?id=${item.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus konten");
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      toast.success(`Konten "${item.title}" dihapus dari penyimpanan`);
    } catch {
      toast.error("Gagal menghapus konten");
    }
  }

  function toggleAccountSelection(id: string) {
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  }

  async function handlePublishToRepliz(e: React.FormEvent) {
    e.preventDefault();
    if (!publishItem) return;
    if (selectedAccountIds.length === 0) {
      toast.error("Pilih minimal 1 akun TikTok atau Shopee (Repliz)");
      return;
    }

    setPublishing(true);
    const toastId = toast.loading(
      scheduleMode === "LATER"
        ? "Menjadwalkan video ke Repliz API..."
        : "Mengirim & mempublikasikan video ke Repliz API..."
    );

    try {
      const res = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentItemId: publishItem.id,
          connectedAccountIds: selectedAccountIds,
          title: publishTitle,
          caption: publishCaption,
          scheduledAt:
            scheduleMode === "LATER" && scheduledAt
              ? new Date(scheduledAt).toISOString()
              : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim ke Repliz");

      toast.success(
        scheduleMode === "LATER"
          ? "Video berhasil dijadwalkan ke TikTok/Shopee via Repliz!"
          : "Video berhasil dipublikasikan ke TikTok/Shopee via Repliz!",
        { id: toastId }
      );
      setPublishItem(null);
      await loadStorageAndAccounts();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mempublikasikan video",
        { id: toastId }
      );
    } finally {
      setPublishing(false);
    }
  }

  const filteredItems = items.filter((item) => {
    if (activeTab === "AI_GENERATED" && item.source !== "AI_GENERATED")
      return false;
    if (activeTab === "MANUAL_UPLOAD" && item.source !== "MANUAL_UPLOAD")
      return false;
    if (activeTab === "READY" && item.status !== "READY") return false;
    if (activeTab === "PUBLISHED" && item.status !== "PUBLISHED") return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const TABS: { id: FilterTab; label: string }[] = [
    { id: "ALL", label: "All Videos" },
    { id: "AI_GENERATED", label: "✨ AI Generated" },
    { id: "MANUAL_UPLOAD", label: "Manual Upload" },
    { id: "READY", label: "Ready" },
    { id: "PUBLISHED", label: "Published" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Content Storage (9:16 Vertical)
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Arahkan kursor pada kartu untuk preview video otomatis, unggah video
            manual, atau distribusikan ke TikTok & Shopee melalui Repliz.
          </p>
          {driveStatus && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-semibold ${
                  driveStatus.isConfigured
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                    : "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                }`}
              >
                <HardDrive className="h-3 w-3" />
                {driveStatus.isConfigured
                  ? `Google Drive aktif (${driveStatus.authMethod})`
                  : "Google Drive belum dikonfigurasi"}
              </span>
              <a
                href={driveStatus.folderUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[10px] font-medium text-indigo-300 hover:text-indigo-200"
              >
                Folder {driveStatus.folderId.slice(0, 8)}…
                <ExternalLink className="h-3 w-3" />
              </a>
              {driveStatus.serviceAccountEmail && (
                <span className="text-[10px] text-zinc-500">
                  Bagikan folder ke {driveStatus.serviceAccountEmail}
                </span>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-400 hover:to-violet-400"
        >
          <Upload className="h-4 w-4" />
          <span>Upload Video Manual</span>
        </button>
      </div>

      {/* Filter Bar & Search */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111113] p-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul atau hashtag video..."
            className="w-full rounded-xl border border-white/10 bg-[#09090B] py-1.5 pl-9 pr-3 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* 9:16 Video Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="aspect-[9/16] animate-pulse rounded-2xl border border-white/[0.08] bg-[#111113]"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#111113] py-16 text-center">
          <Film className="h-10 w-10 text-zinc-500" />
          <h3 className="mt-3 text-base font-bold text-white">
            Tidak Ada Konten Video Ditemukan
          </h3>
          <p className="mt-1 max-w-md text-xs text-zinc-400">
            Unggah video dari perangkat lokal Anda atau picu pembuatan video AI
            dari menu AI Briefs.
          </p>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Video Sekarang</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filteredItems.map((item) => (
            <VideoCard
              key={item.id}
              item={item}
              onPublish={openPublishDrawer}
              onEdit={openEditModal}
              onDelete={handleDeleteItem}
              onFullscreen={setFullscreenItem}
              onRenderFromRefs={handleRenderFromRefs}
              renderingId={renderingId}
            />
          ))}
        </div>
      )}

      {/* Slide-over Publish Drawer (Right Side) */}
      <AnimatePresence>
        {publishItem && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className="flex h-full w-full max-w-3xl flex-col overflow-y-auto border-l border-white/10 bg-[#111113] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-bold text-indigo-300">
                    REPLIZ MULTI-CHANNEL PUBLISHER
                  </span>
                  <h2 className="mt-1 text-lg font-bold text-white">
                    Upload / Jadwalkan ke TikTok & Shopee
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPublishItem(null)}
                  className="rounded-xl p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-6 grid flex-1 gap-6 md:grid-cols-12">
                {/* Left Column: 9:16 Video Player Preview */}
                <div className="md:col-span-5">
                  <div className="aspect-[9/16] overflow-hidden rounded-2xl border border-white/10 bg-black">
                    <video
                      src={
                        parseGoogleDriveFileId(publishItem.videoUrl)
                          ? formatDriveStreamUrl(publishItem.videoUrl)
                          : publishItem.videoUrl
                      }
                      poster={publishItem.thumbnailUrl || undefined}
                      controls
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>

                {/* Right Column: Repliz Account Selection & Caption Editor */}
                <form
                  onSubmit={handlePublishToRepliz}
                  className="flex flex-col justify-between space-y-4 md:col-span-7"
                >
                  <div className="space-y-4">
                    {/* Select Connected Repliz Accounts */}
                    <div>
                      <label className="block text-xs font-semibold text-zinc-300">
                        Pilih Akun Terhubung (Repliz TikTok / Shopee)
                      </label>
                      <div className="mt-2 space-y-2">
                        {accounts.map((acc) => {
                          const selected = selectedAccountIds.includes(acc.id);
                          return (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => toggleAccountSelection(acc.id)}
                              className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                                selected
                                  ? "border-indigo-500 bg-indigo-500/15 text-white"
                                  : "border-white/10 bg-[#09090B] text-zinc-400 hover:border-white/20"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                {acc.platform === "TIKTOK" ? (
                                  <span className="rounded-md bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-300 ring-1 ring-pink-500/40">
                                    TikTok
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-[#EE4D2D]/20 px-2 py-0.5 text-[10px] font-bold text-[#ff7659] ring-1 ring-[#EE4D2D]/40">
                                    Shopee
                                  </span>
                                )}
                                <span className="text-xs font-semibold">
                                  {acc.accountName}
                                </span>
                              </div>
                              <div
                                className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                                  selected
                                    ? "border-indigo-400 bg-indigo-500 text-white"
                                    : "border-white/20"
                                }`}
                              >
                                {selected && <Check className="h-3 w-3" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Video Title */}
                    <div>
                      <label className="block text-xs font-semibold text-zinc-300">
                        Judul Postingan
                      </label>
                      <input
                        type="text"
                        required
                        value={publishTitle}
                        onChange={(e) => setPublishTitle(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    {/* Caption & Hashtags */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-semibold text-zinc-300">
                          Caption & Hashtag
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setPublishCaption(
                              (c) =>
                                `${c} #fyp #racuntiktok #shopeefinds #viral2026`
                            )
                          }
                          className="text-[11px] font-medium text-indigo-400 hover:underline"
                        >
                          + Tambah Hashtag Populer
                        </button>
                      </div>
                      <textarea
                        rows={4}
                        required
                        value={publishCaption}
                        onChange={(e) => setPublishCaption(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] p-3 text-xs leading-relaxed text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    {/* Schedule Toggle */}
                    <div>
                      <label className="block text-xs font-semibold text-zinc-300">
                        Waktu Tayang
                      </label>
                      <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#09090B] p-1">
                        <button
                          type="button"
                          onClick={() => setScheduleMode("NOW")}
                          className={`rounded-lg py-2 text-xs font-semibold transition ${
                            scheduleMode === "NOW"
                              ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white"
                              : "text-zinc-400 hover:text-white"
                          }`}
                        >
                          Upload Sekarang
                        </button>
                        <button
                          type="button"
                          onClick={() => setScheduleMode("LATER")}
                          className={`rounded-lg py-2 text-xs font-semibold transition ${
                            scheduleMode === "LATER"
                              ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white"
                              : "text-zinc-400 hover:text-white"
                          }`}
                        >
                          Jadwalkan Waktu
                        </button>
                      </div>

                      {scheduleMode === "LATER" && (
                        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-white/10 bg-[#09090B] px-3 py-2">
                          <Calendar className="h-4 w-4 text-indigo-400" />
                          <input
                            type="datetime-local"
                            required
                            value={scheduledAt}
                            onChange={(e) => setScheduledAt(e.target.value)}
                            className="w-full bg-transparent text-xs text-white focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
                    <button
                      type="button"
                      onClick={() => setPublishItem(null)}
                      className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-white/5"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={publishing}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-400 hover:to-violet-400 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        {publishing
                          ? "Mengirim ke Repliz..."
                          : scheduleMode === "LATER"
                          ? "Jadwalkan via Repliz"
                          : "Publish Sekarang via Repliz"}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Upload Video Manual */}
      <AnimatePresence>
        {uploadOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#111113] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Upload Video Manual
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Unggah file video 9:16 dari perangkat lokal. File disimpan ke
                    folder Google Drive tujuan, lalu bisa dijadwalkan ke Repliz.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={handleManualUploadSubmit}
                className="mt-5 space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    File Video (MP4 / MOV 9:16)
                  </label>
                  <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/15 bg-[#09090B] p-6 text-center transition hover:border-indigo-500/40">
                    <Upload className="h-7 w-7 text-indigo-400" />
                    <span className="mt-2 text-xs font-medium text-zinc-200">
                      {uploadFile
                        ? uploadFile.name
                        : "Klik untuk memilih file video dari komputer"}
                    </span>
                    <span className="mt-1 text-[11px] text-zinc-500">
                      {driveStatus?.isConfigured
                        ? "Otomatis tersimpan ke folder Google Drive"
                        : "Google Drive belum aktif — video disimpan ke storage lokal/Supabase"}
                    </span>
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) =>
                        setUploadFile(e.target.files?.[0] || null)
                      }
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Judul Konten Video
                  </label>
                  <input
                    type="text"
                    required
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="Contoh: Unboxing Paket Flash Sale GlucoCare"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Caption & Hashtag Default
                  </label>
                  <p className="mt-1 text-[11px] text-indigo-300/80">
                    Kosongkan agar AI membaca isi video dan membuat caption otomatis.
                  </p>
                  <textarea
                    rows={3}
                    value={uploadCaption}
                    onChange={(e) => setUploadCaption(e.target.value)}
                    placeholder="Tulis caption dan hashtag untuk TikTok & Shopee..."
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] p-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
                  <button
                    type="button"
                    onClick={() => setUploadOpen(false)}
                    className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 disabled:opacity-50"
                  >
                    {uploading ? "Mengunggah..." : "Simpan ke Storage"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Edit Title & Caption */}
      <AnimatePresence>
        {editingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111113] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <h2 className="text-base font-bold text-white">
                  Edit Judul & Caption Konten
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-lg p-1 text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Judul
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    Caption
                  </label>
                  <textarea
                    rows={4}
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#09090B] p-3 text-sm text-white"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
                  >
                    {savingEdit ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Fullscreen Video Modal with Sound */}
      <AnimatePresence>
        {fullscreenItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setFullscreenItem(null)}
                className="absolute right-3 top-3 z-10 rounded-full bg-black/70 p-2 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="aspect-[9/16] w-full">
                <video
                  src={
                    parseGoogleDriveFileId(fullscreenItem.videoUrl)
                      ? formatDriveStreamUrl(fullscreenItem.videoUrl)
                      : fullscreenItem.videoUrl
                  }
                  controls
                  autoPlay
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="border-t border-white/10 bg-[#111113] p-4">
                <div className="flex items-center gap-1.5 text-[11px] text-indigo-400">
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Full Preview Mode</span>
                </div>
                <p className="mt-1 text-sm font-bold text-white">
                  {fullscreenItem.title}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function StoragePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl">
          <div className="h-96 animate-pulse rounded-2xl bg-[#111113]" />
        </div>
      }
    >
      <StorageContent />
    </Suspense>
  );
}
