"use client";

import React, { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Plug2,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  ShieldCheck,
  KeyRound,
  Layers,
  Sparkles,
  Save,
} from "lucide-react";

type AIProviderOption =
  | "GEMINI_VEO"
  | "FAL_AI"
  | "REPLICATE"
  | "BUILTIN_MOTION";

const AI_MODELS_BY_PROVIDER: Record<
  AIProviderOption,
  { id: string; label: string }[]
> = {
  GEMINI_VEO: [
    {
      id: "veo-2.0-generate-001",
      label: "Google Veo 2.0 (9:16 Video) + Gemini 2.0 Flash Vision",
    },
    {
      id: "veo-3.0-generate-preview",
      label: "Google Veo 3.0 Preview + Gemini 2.0 Flash Vision",
    },
  ],
  FAL_AI: [
    {
      id: "fal-ai/kling-video/v1.6/standard/image-to-video",
      label: "Kling 1.6 Standard Image-to-Video (9:16)",
    },
    {
      id: "fal-ai/wan-i2v",
      label: "Wan 2.1 Image-to-Video (9:16)",
    },
    {
      id: "fal-ai/minimax/video-01/image-to-video",
      label: "Minimax Video-01 Image-to-Video",
    },
  ],
  REPLICATE: [
    {
      id: "wan-video/wan-2.1-i2v-480p",
      label: "Wan 2.1 Image-to-Video 480p",
    },
    {
      id: "minimax/video-01",
      label: "Minimax Hailuo Video-01",
    },
    {
      id: "luma/ray",
      label: "Luma Dream Machine Ray",
    },
  ],
  BUILTIN_MOTION: [
    {
      id: "motion-lookbook-9x16",
      label:
        "Built-in 9:16 Multi-Scene Lookbook & Ken-Burns Synthesizer (Tanpa Biaya API)",
    },
  ],
};

interface ConnectedAccount {
  id: string;
  provider: "REPLIZ" | "CUSTOM";
  platform: "TIKTOK" | "SHOPEE";
  accountName: string;
  externalAccountId: string;
  maskedApiKey: string;
  isConnected: boolean;
  createdAt: string;
}

export default function IntegrationsPage() {
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [loading, setLoading] = useState(true);

  // Repliz API Key Input & Connection Test State
  const [apiKey, setApiKey] = useState("rplz_live_98a7bc65d4e3f2a1");
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{
    connected: boolean;
    message: string;
  } | null>(null);

  // AI Video Engine Configuration State
  const [aiProvider, setAiProvider] =
    useState<AIProviderOption>("BUILTIN_MOTION");
  const [aiModel, setAiModel] = useState("motion-lookbook-9x16");
  const [aiApiKey, setAiApiKey] = useState("");
  const [showAiKey, setShowAiKey] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [savingAi, setSavingAi] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{
    connected: boolean;
    message: string;
  } | null>(null);

  // Manual Account Form State
  const [manualName, setManualName] = useState("");
  const [manualPlatform, setManualPlatform] = useState<"TIKTOK" | "SHOPEE">(
    "TIKTOK"
  );
  const [addingManual, setAddingManual] = useState(false);

  const loadAccounts = useCallback(async () => {
    try {
      const [res, aiRes] = await Promise.all([
        fetch("/api/integrations"),
        fetch("/api/ai-settings"),
      ]);
      const data = await res.json();
      setAccounts(data.accounts || []);

      if (aiRes.ok) {
        const aiData = await aiRes.json();
        if (aiData.settings) {
          const prov = (aiData.settings.provider ||
            "BUILTIN_MOTION") as AIProviderOption;
          setAiProvider(prov);
          setAiModel(
            aiData.settings.model ||
              AI_MODELS_BY_PROVIDER[prov]?.[0]?.id ||
              "motion-lookbook-9x16"
          );
          if (aiData.settings.apiKey) {
            setAiApiKey(aiData.settings.apiKey);
          }
        }
      }
    } catch {
      toast.error("Gagal memuat daftar koneksi akun");
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleTestAiConnection() {
    setTestingAi(true);
    setAiFeedback(null);
    try {
      const res = await fetch("/api/ai-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TEST",
          provider: aiProvider,
          apiKey: aiApiKey,
          model: aiModel,
        }),
      });
      const data = await res.json();
      setAiFeedback({
        connected: Boolean(data.connected),
        message: data.message || "Tes koneksi AI selesai",
      });
      if (data.connected) {
        toast.success(data.message);
      } else {
        toast.error(data.message || "Koneksi AI gagal");
      }
    } catch {
      toast.error("Gagal menguji koneksi AI Provider");
    } finally {
      setTestingAi(false);
    }
  }

  async function handleSaveAiSettings() {
    setSavingAi(true);
    try {
      const res = await fetch("/api/ai-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE",
          provider: aiProvider,
          apiKey: aiApiKey,
          model: aiModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan");
      toast.success(data.message || "Pengaturan AI Video disimpan!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan AI"
      );
    } finally {
      setSavingAi(false);
    }
  }

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  async function handleTestConnection() {
    if (!apiKey.trim()) {
      toast.error("Masukkan API Key Repliz terlebih dahulu");
      return;
    }

    setTesting(true);
    setTestFeedback(null);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TEST_CONNECTION",
          apiKey,
        }),
      });
      const data = await res.json();
      setTestFeedback({
        connected: Boolean(data.connected),
        message: data.message || "Tes koneksi selesai",
      });

      if (data.connected) {
        toast.success(data.message);
      } else {
        toast.error(data.message || "Koneksi gagal");
      }
    } catch {
      toast.error("Gagal menguji koneksi ke Repliz");
    } finally {
      setTesting(false);
    }
  }

  async function handleSyncReplizAccounts() {
    if (!apiKey.trim()) {
      toast.error("Masukkan API Key Repliz terlebih dahulu");
      return;
    }

    setSyncing(true);
    const toastId = toast.loading(
      "Menyinkronkan akun TikTok & Shopee dari Repliz Gateway..."
    );
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SYNC_REPLIZ",
          apiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal sinkronisasi");

      setAccounts(data.accounts || []);
      toast.success(data.message || "Akun berhasil disinkronkan!", {
        id: toastId,
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyinkronkan akun",
        { id: toastId }
      );
    } finally {
      setSyncing(false);
    }
  }

  async function handleAddManualAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!manualName.trim() || !apiKey.trim()) {
      toast.error("Nama akun dan API Key wajib diisi");
      return;
    }

    setAddingManual(true);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ADD_MANUAL",
          apiKey,
          platform: manualPlatform,
          accountName: manualName,
          provider: "REPLIZ",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menambah akun");

      toast.success(
        `Akun ${manualPlatform} "${manualName}" berhasil dihubungkan!`
      );
      setManualName("");
      await loadAccounts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah akun");
    } finally {
      setAddingManual(false);
    }
  }

  async function handleToggleAccountStatus(acc: ConnectedAccount) {
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TOGGLE_STATUS",
          id: acc.id,
          isConnected: !acc.isConnected,
        }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status koneksi");
      await loadAccounts();
      toast.success(
        !acc.isConnected
          ? `Akun ${acc.accountName} kembali terhubung`
          : `Akun ${acc.accountName} diputuskan sementara`
      );
    } catch {
      toast.error("Gagal memperbarui status akun");
    }
  }

  async function handleDeleteAccount(acc: ConnectedAccount) {
    try {
      const res = await fetch(`/api/integrations?id=${acc.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus akun");
      setAccounts((prev) => prev.filter((a) => a.id !== acc.id));
      toast.success(`Koneksi "${acc.accountName}" dihapus`);
    } catch {
      toast.error("Gagal menghapus akun");
    }
  }

  const connectedCount = accounts.filter((a) => a.isConnected).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Integrations & Repliz Gateway
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Hubungkan API Key Repliz Anda untuk menyinkronkan dan mempublikasikan
            konten video otomatis ke TikTok & Shopee Video.
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <span>{connectedCount} Akun Aktif Terhubung</span>
        </div>
      </div>

      {/* AI Video Generation Engine Configuration Card */}
      <div className="rounded-2xl border border-indigo-500/25 bg-[#111113] p-6 shadow-xl">
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">
                  AI Video Generator Engine (9:16 Vertical)
                </h2>
                <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                  {aiProvider}
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Pilih provider AI Video (Google Gemini Veo, Fal.ai Kling/Wan,
                Replicate, atau Built-in Motion Synthesizer dari foto referensi).
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-12">
          {/* Provider Selector */}
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-zinc-300">
              Provider AI Video
            </label>
            <select
              value={aiProvider}
              onChange={(e) => {
                const nextProv = e.target.value as AIProviderOption;
                setAiProvider(nextProv);
                setAiModel(
                  AI_MODELS_BY_PROVIDER[nextProv]?.[0]?.id ||
                    "motion-lookbook-9x16"
                );
                setAiFeedback(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="BUILTIN_MOTION">
                Built-in Motion Video dari Foto Referensi (Gratis / Tanpa Key)
              </option>
              <option value="GEMINI_VEO">
                Google Gemini / Veo (Google AI Studio API Key)
              </option>
              <option value="FAL_AI">
                Fal.ai (Kling 1.6 / Wan 2.1 / Minimax)
              </option>
              <option value="REPLICATE">
                Replicate (Wan 2.1 / Minimax / Luma Ray)
              </option>
            </select>
          </div>

          {/* Model Selector */}
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-zinc-300">
              Model Generasi Video
            </label>
            <select
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {(AI_MODELS_BY_PROVIDER[aiProvider] || []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* API Key Input */}
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-zinc-300">
              {aiProvider === "BUILTIN_MOTION"
                ? "API Key (Tidak Diperlukan untuk Mode Built-in)"
                : `API Key (${aiProvider})`}
            </label>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type={showAiKey ? "text" : "password"}
                value={aiApiKey}
                disabled={aiProvider === "BUILTIN_MOTION"}
                onChange={(e) => setAiApiKey(e.target.value)}
                placeholder={
                  aiProvider === "BUILTIN_MOTION"
                    ? "Mode Built-in Aktif (Tanpa API Key)"
                    : aiProvider === "GEMINI_VEO"
                    ? "AIzaSy..."
                    : aiProvider === "FAL_AI"
                    ? "key_id:key_secret..."
                    : "r8_..."
                }
                className="w-full rounded-xl border border-white/10 bg-[#09090B] py-2.5 pl-10 pr-10 font-mono text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
              />
              {aiProvider !== "BUILTIN_MOTION" && (
                <button
                  type="button"
                  onClick={() => setShowAiKey((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  {showAiKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {aiFeedback && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-4 flex items-center gap-2.5 rounded-xl border p-3.5 text-xs ${
              aiFeedback.connected
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {aiFeedback.connected ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-red-400" />
            )}
            <span>{aiFeedback.message}</span>
          </motion.div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleTestAiConnection}
            disabled={testingAi}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-zinc-100 transition hover:bg-white/[0.08] disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>{testingAi ? "Menguji AI Engine..." : "Test AI Engine"}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAiSettings}
            disabled={savingAi}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:from-indigo-400 hover:to-violet-400 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>
              {savingAi ? "Menyimpan..." : "Simpan Konfigurasi AI Video"}
            </span>
          </button>
        </div>
      </div>

      {/* Repliz Gateway Connection Card */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#111113] p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/20">
                <Plug2 className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">
                    Repliz Social Commerce API
                  </h2>
                  <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                    PRIMARY PROVIDER
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  Adapter modular di{" "}
                  <code className="text-indigo-300">
                    lib/publishers/repliz.ts
                  </code>
                </p>
              </div>
            </div>
          </div>

          {/* API Key Input with Show/Hide */}
          <div>
            <label className="block text-xs font-semibold text-zinc-300">
              Repliz API Key
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Masukkan Repliz Live / Sandbox API Key..."
                  className="w-full rounded-xl border border-white/10 bg-[#09090B] py-2.5 pl-10 pr-10 font-mono text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  title={showKey ? "Sembunyikan API Key" : "Tampilkan API Key"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  {showKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Visual Feedback on Test Connection */}
          {testFeedback && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-xs ${
                testFeedback.connected
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/30 bg-red-500/10 text-red-300"
              }`}
            >
              {testFeedback.connected ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-red-400" />
              )}
              <span>{testFeedback.message}</span>
            </motion.div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-zinc-100 transition hover:bg-white/[0.08] disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>{testing ? "Menguji Koneksi..." : "Test Connection"}</span>
            </button>

            <button
              type="button"
              onClick={handleSyncReplizAccounts}
              disabled={syncing}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:from-indigo-400 hover:to-violet-400 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
              />
              <span>
                {syncing
                  ? "Menyinkronkan Akun..."
                  : "Sinkronisasi Akun TikTok & Shopee"}
              </span>
            </button>
          </div>
        </div>

        {/* Right 5 cols: Add Specific Account / Custom Provider */}
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111113] p-6 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <Layers className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-white">
              Tambah Akun Toko Manual
            </h3>
          </div>
          <p className="text-xs text-zinc-400">
            Daftarkan akun TikTok Shop atau Shopee Video tambahan secara
            spesifik ke dalam daftar distribusi Repliz.
          </p>

          <form onSubmit={handleAddManualAccount} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-zinc-300">
                Pilih Platform
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setManualPlatform("TIKTOK")}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    manualPlatform === "TIKTOK"
                      ? "border-cyan-400 bg-cyan-500/15 text-cyan-300"
                      : "border-white/10 bg-[#09090B] text-zinc-400"
                  }`}
                >
                  TikTok Shop
                </button>
                <button
                  type="button"
                  onClick={() => setManualPlatform("SHOPEE")}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    manualPlatform === "SHOPEE"
                      ? "border-[#EE4D2D] bg-[#EE4D2D]/20 text-[#ff7659]"
                      : "border-white/10 bg-[#09090B] text-zinc-400"
                  }`}
                >
                  Shopee Video
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300">
                Username / Nama Toko
              </label>
              <input
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder={
                  manualPlatform === "TIKTOK"
                    ? "@namatoko.official"
                    : "Nama Toko Official Shopee"
                }
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={addingManual}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 py-2.5 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {addingManual ? "Menambahkan..." : "Tambahkan ke Daftar Akun"}
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Synchronized TikTok & Shopee Accounts List */}
      <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111113] p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">
              Daftar Akun TikTok & Shopee Tersinkronisasi
            </h2>
            <p className="text-xs text-zinc-400">
              Akun yang aktif akan muncul pada Slide-over Drawer saat Anda
              menekan tombol Publish di Content Storage.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-xl bg-white/[0.04]"
              />
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 py-12 text-center">
            <Plug2 className="mx-auto h-8 w-8 text-zinc-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-300">
              Belum ada akun TikTok / Shopee yang terhubung
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Klik tombol Sinkronisasi Akun TikTok & Shopee di atas.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                  acc.isConnected
                    ? "border-white/10 bg-[#09090B]"
                    : "border-white/5 bg-[#09090B]/50 opacity-65"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    {acc.platform === "TIKTOK" ? (
                      <span className="inline-flex items-center rounded-md bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-bold text-cyan-300 ring-1 ring-pink-500/30">
                        TikTok
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-[#EE4D2D]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#ff7659] ring-1 ring-[#EE4D2D]/40">
                        Shopee
                      </span>
                    )}

                    {/* Status Pulse Dot */}
                    <button
                      type="button"
                      onClick={() => handleToggleAccountStatus(acc)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold text-zinc-300 hover:bg-white/[0.08]"
                    >
                      <span className="relative flex h-2 w-2">
                        {acc.isConnected && (
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        )}
                        <span
                          className={`relative inline-flex h-2 w-2 rounded-full ${
                            acc.isConnected ? "bg-emerald-500" : "bg-zinc-500"
                          }`}
                        />
                      </span>
                      <span>
                        {acc.isConnected ? "Connected" : "Disconnected"}
                      </span>
                    </button>
                  </div>

                  <h3 className="mt-3 text-sm font-bold text-white">
                    {acc.accountName}
                  </h3>
                  <p className="mt-1 font-mono text-[11px] text-zinc-500">
                    ID: {acc.externalAccountId}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                    Key: {acc.maskedApiKey}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
                    Provider: {acc.provider}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteAccount(acc)}
                    title="Hapus Akun"
                    className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-red-500/15 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
