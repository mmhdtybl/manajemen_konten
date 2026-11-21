"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  selesaikanTahap,
  stagesAwal,
  type StageRow,
} from "@/lib/stages";
import { canTransition, scheduleBlockers, type KontenStatus } from "@/lib/workflow";
import { PLATFORMS, type ActionState, type ContentRow, type Platform } from "@/lib/types";

async function auth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

function revalidasi(id?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/konten");
  revalidatePath("/produksi");
  revalidatePath("/kalender");
  if (id) revalidatePath(`/konten/${id}`);
}

function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function parseJadwal(raw: string): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new Error("Format jadwal tidak valid.");
  return d.toISOString();
}

interface Validasi {
  judul: string;
  deskripsi: string;
  platform: Platform;
  jadwal: string | null;
  link: string;
  tags: string[];
}

function validasi(formData: FormData): Validasi {
  const judul = String(formData.get("judul") ?? "").trim();
  const deskripsi = String(formData.get("deskripsi") ?? "").trim();
  const platform = String(formData.get("platform") ?? "");
  const link = String(formData.get("link_affiliate") ?? "").trim();

  if (!judul) throw new Error("Judul wajib diisi.");
  if (judul.length > 300) throw new Error("Judul maksimal 300 karakter.");
  if (!(PLATFORMS as readonly string[]).includes(platform)) {
    throw new Error("Platform tidak dikenal.");
  }

  const jadwal = parseJadwal(String(formData.get("jadwal") ?? ""));
  if (jadwal && new Date(jadwal).getTime() <= Date.now()) {
    throw new Error("Jadwal tayang harus di masa depan.");
  }

  return {
    judul,
    deskripsi,
    platform: platform as Platform,
    jadwal,
    link,
    tags: parseTags(String(formData.get("tags") ?? "")),
  };
}

function ambilError(e: unknown): string {
  return e instanceof Error ? e.message : "Terjadi kesalahan, coba lagi.";
}

export async function buatKontenAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const v = validasi(formData);
    const { supabase, user } = await auth();

    const { data: baru, error } = await supabase
      .from("contents")
      .insert({
        user_id: user.id,
        judul: v.judul,
        deskripsi: v.deskripsi,
        platform: v.platform,
        status: "draft",
        jadwal: v.jadwal,
        link_affiliate: v.link,
        tags: v.tags,
      })
      .select("id")
      .single();

    if (error || !baru) throw new Error(error?.message ?? "Gagal menyimpan konten.");

    const rows = stagesAwal(v.jadwal, new Date()).map((s) => ({
      ...s,
      content_id: baru.id as string,
      user_id: user.id,
    }));
    const { error: stageError } = await supabase.from("content_stages").insert(rows);
    if (stageError) throw new Error(stageError.message);

    revalidasi();
    redirect(`/konten/${baru.id}`);
  } catch (e) {
    // redirect() melempar error khusus — biarkan lolos.
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { error: ambilError(e) };
  }
}

export async function updateKontenAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const id = String(formData.get("id") ?? "");
    if (!id) throw new Error("Konten tidak ditemukan.");
    const v = validasi(formData);
    const { supabase } = await auth();

    const { data, error } = await supabase
      .from("contents")
      .update({
        judul: v.judul,
        deskripsi: v.deskripsi,
        platform: v.platform,
        jadwal: v.jadwal,
        link_affiliate: v.link,
        tags: v.tags,
      })
      .eq("id", id)
      .select("id")
      .single();

    if (error || !data) throw new Error(error?.message ?? "Gagal menyimpan perubahan.");

    revalidasi(id);
    return { message: "Perubahan disimpan." };
  } catch (e) {
    return { error: ambilError(e) };
  }
}

export async function hapusKontenAction(id: string): Promise<void> {
  const { supabase } = await auth();
  await supabase.from("contents").delete().eq("id", id);
  revalidasi();
  redirect("/konten");
}

async function transisi(
  id: string,
  to: KontenStatus,
  extra?: (ctx: {
    supabase: Awaited<ReturnType<typeof auth>>["supabase"];
    konten: ContentRow;
    stages: { stage_key: string; status: string; urutan: number }[];
  }) => Promise<string | null>
): Promise<ActionState> {
  const { supabase } = await auth();

  const { data: konten } = await supabase
    .from("contents")
    .select("*")
    .eq("id", id)
    .single();
  if (!konten) return { error: "Konten tidak ditemukan." };
  const k = konten as ContentRow;

  const { data: stagesRaw } = await supabase
    .from("content_stages")
    .select("stage_key, status, urutan")
    .eq("content_id", id)
    .order("urutan", { ascending: true });
  const stages = stagesRaw ?? [];

  if (k.status === to) return { message: "Sudah dalam status tersebut." };
  if (!canTransition(k.status, to)) {
    return { error: `Transisi ${k.status} → ${to} tidak diizinkan.` };
  }

  if (extra) {
    const pesan = await extra({ supabase, konten: k, stages });
    if (pesan) return { error: pesan };
  }

  // eq(status) = penjaga idempoten: klik ganda tidak pernah mengubah dua kali.
  const { error } = await supabase
    .from("contents")
    .update({ status: to })
    .eq("id", id)
    .eq("status", k.status);
  if (error) return { error: error.message };

  revalidasi(id);
  return { message: `Status konten kini "${to}".` };
}

/**
 * Wrapper untuk <form action> langsung (mis. tombol cepat di halaman
 * Produksi): menerima field tersembunyi `aksi` + `id`, lalu meneruskan ke
 * aksi transisi yang sesuai. Return void sesuai tipe form action React.
 */
export async function aksiFormAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const jenis = String(formData.get("aksi") ?? "");
  if (!id) return;

  switch (jenis) {
    case "mulai":
      await mulaiProduksiAction(id);
      break;
    case "selesai":
      await selesaikanTahapAction(id);
      break;
    case "jadwalkan":
      await jadwalkanAction(id);
      break;
    case "tarik":
      await tarikKeProduksiAction(id);
      break;
    case "terbit":
      await terbitkanAction(id);
      break;
    case "gagal":
      await tandaiGagalAction(id);
      break;
    case "ulang":
      await produksiUlangAction(id);
      break;
  }
}

/** draft -> produksi: mulai tahap pertama. */
export async function mulaiProduksiAction(id: string): Promise<ActionState> {
  return transisi(id, "produksi", async ({ supabase, stages }) => {
    if (stages.some((s) => s.status === "in_progress")) return null;
    const target = stages.find((s) => s.status === "pending");
    if (!target) return "Tidak ada tahap yang bisa dimulai.";
    const { error } = await supabase
      .from("content_stages")
      .update({ status: "in_progress" })
      .eq("content_id", id)
      .eq("stage_key", target.stage_key)
      .eq("status", "pending");
    return error ? error.message : null;
  });
}

/** Tandai tahap berjalan selesai -> tahap berikutnya otomatis dimulai. */
export async function selesaikanTahapAction(id: string): Promise<ActionState> {
  try {
    const { supabase } = await auth();

    const { data: konten } = await supabase
      .from("contents")
      .select("status")
      .eq("id", id)
      .single();
    if (!konten) return { error: "Konten tidak ditemukan." };
    if (konten.status !== "produksi") {
      return { error: "Konten sedang tidak dalam tahap produksi." };
    }

    const { data: stagesRaw } = await supabase
      .from("content_stages")
      .select("*")
      .eq("content_id", id)
      .order("urutan", { ascending: true });
    const stages = (stagesRaw ?? []) as unknown as StageRow[];

    // Melempar error bila tidak ada tahap in_progress -> klik dobel aman.
    const hasil = selesaikanTahap(stages);

    const berubah = hasil.filter((s, i) => s.status !== stages[i].status);
    for (const s of berubah) {
      const asal = stages.find((x) => x.stage_key === s.stage_key)!;
      const { error } = await supabase
        .from("content_stages")
        .update({
          status: s.status,
          completed_at: s.status === "done" ? new Date().toISOString() : null,
        })
        .eq("content_id", id)
        .eq("stage_key", s.stage_key)
        .eq("status", asal.status); // penjaga idempoten
      if (error) return { error: error.message };
    }

    revalidasi(id);
    const semuaSelesai = hasil.every((s) => s.status === "done");
    return {
      message: semuaSelesai
        ? "Semua tahap selesai — konten siap dijadwalkan."
        : "Tahap diselesaikan, tahap berikutnya dimulai.",
    };
  } catch (e) {
    return { error: ambilError(e) };
  }
}

/** produksi -> terjadwal, dengan guard scheduleBlockers. */
export async function jadwalkanAction(id: string): Promise<ActionState> {
  return transisi(id, "terjadwal", async ({ konten, stages }) => {
    const blockers = scheduleBlockers({ jadwal: konten.jadwal }, stages);
    if (blockers.length > 0) return blockers.join(" ");
    return null;
  });
}

/** terjadwal -> produksi (tarik kembali). */
export async function tarikKeProduksiAction(id: string): Promise<ActionState> {
  return transisi(id, "produksi");
}

/** terjadwal -> terbit (publikasi manual). */
export async function terbitkanAction(id: string): Promise<ActionState> {
  return transisi(id, "terbit");
}

/** terjadwal -> gagal. */
export async function tandaiGagalAction(id: string): Promise<ActionState> {
  return transisi(id, "gagal");
}

/** gagal -> produksi: buka kembali tahap Upload untuk diulang. */
export async function produksiUlangAction(id: string): Promise<ActionState> {
  return transisi(id, "produksi", async ({ supabase, stages }) => {
    if (stages.some((s) => s.status === "in_progress")) return null;
    const pending = stages.find((s) => s.status === "pending");
    const target = pending ?? stages.find((s) => s.urutan === 5);
    if (!target) return "Tahapan tidak ditemukan.";
    const { error } = await supabase
      .from("content_stages")
      .update({ status: "in_progress", completed_at: null })
      .eq("content_id", id)
      .eq("stage_key", target.stage_key)
      .in("status", ["pending", "done"]);
    return error ? error.message : null;
  });
}
