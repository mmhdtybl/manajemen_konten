export const STAGES = [
  { key: "Drafting", label: "Drafting / Naskah" },
  { key: "Shoot", label: "Shoot Video" },
  { key: "Editing", label: "Editing" },
  { key: "Desain", label: "Desain / Thumbnail" },
  { key: "Upload", label: "Upload & Publish" },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];
export type StageStatus = "pending" | "in_progress" | "done";

export const STAGE_STATUS_LABEL: Record<StageStatus, string> = {
  pending: "Belum mulai",
  in_progress: "Berjalan",
  done: "Selesai",
};

export interface StageRow {
  stage_key: string;
  urutan: number;
  status: StageStatus;
  due_date: string | null;
}

export function toYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Membagi rata tanggal tenggat 5 tahap produksi antara waktu mulai dan
 * deadline. Tanpa deadline (atau deadline sudah lewat) -> semua null.
 */
export function hitungTanggalTahap(deadline: string | null, mulai: Date): (string | null)[] {
  const kosong: (string | null)[] = STAGES.map(() => null);
  if (!deadline) return kosong;

  const akhirMs = new Date(deadline).getTime();
  const mulaiMs = mulai.getTime();
  if (!Number.isFinite(akhirMs) || akhirMs <= mulaiMs) return kosong;

  const span = akhirMs - mulaiMs;
  const n = STAGES.length;
  return STAGES.map((_, i) => toYMD(new Date(mulaiMs + (span * (i + 1)) / n)));
}

/** Payload pembuatan 5 baris content_stages saat konten baru dibuat. */
export function stagesAwal(deadline: string | null, mulai: Date): StageRow[] {
  const due = hitungTanggalTahap(deadline, mulai);
  return STAGES.map((s, i) => ({
    stage_key: s.key,
    urutan: i + 1,
    status: "pending" as StageStatus,
    due_date: due[i],
  }));
}

/**
 * Tandai sebuah tahap in_progress sebagai done, lalu otomatis mulai tahap
 * berikutnya. Melempar error kalau tahap bukan berstatus in_progress —
 * inilah yang membuat aksi klik dobel tidak bisa menyelesaikan tahap dua
 * kali (idempoten).
 */
export function selesaikanTahap(stages: StageRow[]): StageRow[] {
  const idx = stages.findIndex((s) => s.status === "in_progress");
  if (idx === -1) {
    throw new Error("Tidak ada tahap yang sedang berjalan (sudah pernah diselesaikan?).");
  }
  return stages.map((s, i) => {
    if (i === idx) return { ...s, status: "done" as StageStatus };
    if (i === idx + 1 && s.status === "pending") {
      return { ...s, status: "in_progress" as StageStatus };
    }
    return s;
  });
}
