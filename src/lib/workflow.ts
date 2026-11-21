export type KontenStatus = "draft" | "produksi" | "terjadwal" | "terbit" | "gagal";

export const KONTEN_STATUS: readonly KontenStatus[] = [
  "draft",
  "produksi",
  "terjadwal",
  "terbit",
  "gagal",
] as const;

export const KONTEN_STATUS_LABEL: Record<KontenStatus, string> = {
  draft: "Draft",
  produksi: "Produksi",
  terjadwal: "Terjadwal",
  terbit: "Terbit",
  gagal: "Gagal",
};

const TRANSITIONS: Record<KontenStatus, readonly KontenStatus[]> = {
  draft: ["produksi"],
  produksi: ["terjadwal", "draft"],
  terjadwal: ["terbit", "produksi", "gagal"],
  terbit: [],
  gagal: ["produksi", "terjadwal"],
};

export function canTransition(from: string, to: string): boolean {
  if (!(from in TRANSITIONS)) return false;
  const allowed = TRANSITIONS[from as KontenStatus];
  return (allowed as readonly string[]).includes(to);
}

export interface StageSelesai {
  status: string;
}

export interface JadwalInfo {
  jadwal: string | null;
}

/**
 * Alasan-alasan yang membuat sebuah konten BELUM boleh dipindah ke
 * status "terjadwal". Array kosong = boleh dijadwalkan.
 */
export function scheduleBlockers(
  konten: JadwalInfo,
  stages: StageSelesai[]
): string[] {
  const blockers: string[] = [];

  const belumSelesai = stages.filter((s) => s.status !== "done").length;
  if (stages.length === 0) {
    blockers.push("Belum ada tahapan produksi.");
  } else if (belumSelesai > 0) {
    blockers.push(`Masih ada ${belumSelesai} tahap yang belum selesai.`);
  }

  if (!konten.jadwal) {
    blockers.push("Tanggal jadwal tayang belum diisi.");
  } else if (new Date(konten.jadwal).getTime() <= Date.now()) {
    blockers.push("Jadwal tayang sudah lewat, pilih waktu di masa depan.");
  }

  return blockers;
}
