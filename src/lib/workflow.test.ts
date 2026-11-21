import { describe, expect, it } from "vitest";
import { canTransition, scheduleBlockers } from "./workflow";

describe("state machine status konten", () => {
  it("draft hanya boleh berpindah ke produksi", () => {
    expect(canTransition("draft", "produksi")).toBe(true);
    expect(canTransition("draft", "terjadwal")).toBe(false);
    expect(canTransition("draft", "terbit")).toBe(false);
    expect(canTransition("draft", "gagal")).toBe(false);
  });

  it("produksi boleh dijadwalkan atau kembali ke draft", () => {
    expect(canTransition("produksi", "terjadwal")).toBe(true);
    expect(canTransition("produksi", "draft")).toBe(true);
    expect(canTransition("produksi", "terbit")).toBe(false);
  });

  it("terjadwal boleh terbit, ditarik ke produksi, atau gagal", () => {
    expect(canTransition("terjadwal", "terbit")).toBe(true);
    expect(canTransition("terjadwal", "produksi")).toBe(true);
    expect(canTransition("terjadwal", "gagal")).toBe(true);
    expect(canTransition("terjadwal", "draft")).toBe(false);
  });

  it("terbit bersifat terminal", () => {
    expect(canTransition("terbit", "produksi")).toBe(false);
    expect(canTransition("terbit", "gagal")).toBe(false);
    expect(canTransition("terbit", "draft")).toBe(false);
    expect(canTransition("terbit", "terbit")).toBe(false);
  });

  it("gagal bisa kembali diproduksi atau dijadwalkan ulang", () => {
    expect(canTransition("gagal", "produksi")).toBe(true);
    expect(canTransition("gagal", "terjadwal")).toBe(true);
    expect(canTransition("gagal", "terbit")).toBe(false);
  });

  it("transisi dari status tak dikenal selalu ditolak", () => {
    expect(canTransition("arsip" as never, "draft")).toBe(false);
    expect(canTransition("draft", "arsip" as never)).toBe(false);
  });
});

describe("scheduleBlockers", () => {
  const selesai = { status: "done" as const };
  const belum = { status: "pending" as const };
  const jadwalMasaDepan = "2999-01-01T10:00:00+07:00";
  const jadwalLewat = "2000-01-01T10:00:00+07:00";

  it("menolak kalau masih ada tahap yang belum selesai", () => {
    const blockers = scheduleBlockers(
      { jadwal: jadwalMasaDepan },
      [selesai, selesai, belum, belum, belum]
    );
    expect(blockers.some((b) => b.includes("tahap"))).toBe(true);
  });

  it("menolak kalau jadwal belum diisi", () => {
    const blockers = scheduleBlockers({ jadwal: null }, [selesai, selesai, selesai, selesai, selesai]);
    expect(blockers.some((b) => b.includes("jadwal"))).toBe(true);
  });

  it("menolak kalau jadwal sudah lewat", () => {
    const blockers = scheduleBlockers({ jadwal: jadwalLewat }, [selesai, selesai, selesai, selesai, selesai]);
    expect(blockers.some((b) => b.includes("lewat"))).toBe(true);
  });

  it("tanpa blocker kalau semua tahap selesai dan jadwal masih depan", () => {
    const blockers = scheduleBlockers({ jadwal: jadwalMasaDepan }, [selesai, selesai, selesai, selesai, selesai]);
    expect(blockers).toEqual([]);
  });
});
