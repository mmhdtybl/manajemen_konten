import { describe, expect, it } from "vitest";
import {
  STAGES,
  hitungTanggalTahap,
  selesaikanTahap,
  stagesAwal,
  toYMD,
} from "./stages";

describe("STAGES", () => {
  it("punya 5 tahap dengan key unik", () => {
    expect(STAGES).toHaveLength(5);
    const keys = STAGES.map((s) => s.key);
    expect(new Set(keys).size).toBe(5);
    expect(keys).toEqual(["Drafting", "Shoot", "Editing", "Desain", "Upload"]);
  });
});

describe("hitungTanggalTahap", () => {
  const mulai = new Date("2026-10-20T09:00:00+07:00");

  it("mengembalikan semua null kalau deadline tidak diisi", () => {
    expect(hitungTanggalTahap(null, mulai)).toEqual([null, null, null, null, null]);
  });

  it("mengembalikan semua null kalau deadline sudah lewat", () => {
    const lalu = new Date("2026-10-19T09:00:00+07:00");
    expect(hitungTanggalTahap(lalu.toISOString(), mulai)).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  it("membagi rata tanggal tahap antara mulai dan deadline", () => {
    const deadline = new Date("2026-10-30T09:00:00+07:00");
    const hasil = hitungTanggalTahap(deadline.toISOString(), mulai);

    expect(hasil).toHaveLength(5);
    expect(hasil.every((d) => d !== null)).toBe(true);
    const angka = hasil.map((d) => new Date(d as string).getTime());
    for (let i = 1; i < angka.length; i++) {
      expect(angka[i]).toBeGreaterThanOrEqual(angka[i - 1]);
    }
    expect(hasil[4]).toBe(toYMD(deadline));
    expect(angka[0]).toBeGreaterThan(mulai.getTime());
  });
});

describe("stagesAwal", () => {
  it("membuat 5 baris tahap berurutan, semuanya pending", () => {
    const deadline = new Date("2026-10-30T09:00:00+07:00");
    const rows = stagesAwal(deadline.toISOString(), new Date("2026-10-20T09:00:00+07:00"));

    expect(rows).toHaveLength(5);
    expect(rows.map((r) => r.stage_key)).toEqual([
      "Drafting",
      "Shoot",
      "Editing",
      "Desain",
      "Upload",
    ]);
    expect(rows.map((r) => r.urutan)).toEqual([1, 2, 3, 4, 5]);
    expect(rows.every((r) => r.status === "pending")).toBe(true);
    expect(rows[4].due_date).toBe(toYMD(deadline));
  });

  it("due_date null semua kalau tanpa deadline", () => {
    const rows = stagesAwal(null, new Date());
    expect(rows.every((r) => r.due_date === null)).toBe(true);
  });
});

describe("selesaikanTahap", () => {
  const tahap = (key: string, status: "pending" | "in_progress" | "done") => ({
    stage_key: key,
    status,
    urutan: 1,
    due_date: null,
  });

  it("menyelesaikan tahap aktif dan memulai tahap berikutnya", () => {
    const hasil = selesaikanTahap([
      tahap("Drafting", "in_progress"),
      tahap("Shoot", "pending"),
      tahap("Editing", "pending"),
    ]);
    expect(hasil.map((s) => s.status)).toEqual(["done", "in_progress", "pending"]);
  });

  it("tahap terakhir selesai = tidak ada lagi yang in_progress", () => {
    const hasil = selesaikanTahap([
      tahap("Desain", "done"),
      tahap("Upload", "in_progress"),
    ]);
    expect(hasil.map((s) => s.status)).toEqual(["done", "done"]);
  });

  it("menolak tahap yang bukan in_progress (idempoten: tidak bisa dobel)", () => {
    expect(() => selesaikanTahap([tahap("Drafting", "pending")])).toThrow();
    expect(() => selesaikanTahap([tahap("Drafting", "done")])).toThrow();
  });
});

describe("toYMD", () => {
  it("format YYYY-MM-DD sesuai zona waktu lokal", () => {
    expect(toYMD(new Date("2026-01-05T00:30:00"))).toBe("2026-01-05");
    expect(toYMD(new Date("2026-12-31T23:59:59"))).toBe("2026-12-31");
  });
});
