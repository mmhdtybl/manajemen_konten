import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PLATFORM_LABEL, type KontenStatus, type Platform } from "@/lib/types";
import { KONTEN_STATUS, KONTEN_STATUS_LABEL } from "@/lib/workflow";

const CHIP: Record<KontenStatus, string> = {
  draft: "bg-zinc-700 text-zinc-200",
  produksi: "bg-sky-500/20 text-sky-300",
  terjadwal: "bg-amber-500/20 text-amber-300",
  terbit: "bg-emerald-500/20 text-emerald-300",
  gagal: "bg-red-500/20 text-red-300",
};

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default async function KalenderPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>;
}) {
  const { bulan } = await searchParams;
  const sekarang = new Date();

  let tahun = sekarang.getFullYear();
  let bulanIdx = sekarang.getMonth(); // 0-11
  if (bulan && /^\d{4}-\d{2}$/.test(bulan)) {
    const [y, m] = bulan.split("-").map(Number);
    if (m >= 1 && m <= 12) {
      tahun = y;
      bulanIdx = m - 1;
    }
  }

  const awal = new Date(tahun, bulanIdx, 1);
  const akhir = new Date(tahun, bulanIdx + 1, 1);
  const jumlahHari = new Date(tahun, bulanIdx + 1, 0).getDate();
  const offsetSenin = (awal.getDay() + 6) % 7;

  const supabase = await createClient();
  const { data } = await supabase
    .from("contents")
    .select("id, judul, platform, status, jadwal")
    .not("jadwal", "is", null)
    .gte("jadwal", awal.toISOString())
    .lt("jadwal", akhir.toISOString())
    .order("jadwal", { ascending: true });

  const items = (data ?? []) as {
    id: string;
    judul: string;
    platform: Platform;
    status: KontenStatus;
    jadwal: string;
  }[];

  const perHari = new Map<number, typeof items>();
  for (const it of items) {
    const tgl = new Date(it.jadwal).getDate();
    const arr = perHari.get(tgl) ?? [];
    arr.push(it);
    perHari.set(tgl, arr);
  }

  const prev = new Date(tahun, bulanIdx - 1, 1);
  const next = new Date(tahun, bulanIdx + 1, 1);
  const hrefBulan = (d: Date) => `/kalender?bulan=${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

  const namaBulan = awal.toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Kalender</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Jadwal tayang konten per bulan — {items.length} konten terjadwal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={hrefBulan(prev)}
            className="rounded-lg border border-zinc-700 p-2 text-zinc-300 hover:border-zinc-500"
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft size={16} />
          </Link>
          <Link
            href="/kalender"
            className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-500"
          >
            Bulan Ini
          </Link>
          <Link
            href={hrefBulan(next)}
            className="rounded-lg border border-zinc-700 p-2 text-zinc-300 hover:border-zinc-500"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight size={16} />
          </Link>
        </div>
      </div>

      <h2 className="mt-5 text-lg font-semibold">{namaBulan}</h2>

      <div className="mt-3 grid grid-cols-7 gap-2 text-center text-xs font-medium text-zinc-500">
        {HARI.map((h) => (
          <div key={h} className="py-1">
            {h}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-2">
        {Array.from({ length: offsetSenin }).map((_, i) => (
          <div key={`kosong-${i}`} />
        ))}
        {Array.from({ length: jumlahHari }).map((_, i) => {
          const tgl = i + 1;
          const hariIni = perHari.get(tgl) ?? [];
          const iniHariIni =
            tahun === sekarang.getFullYear() &&
            bulanIdx === sekarang.getMonth() &&
            tgl === sekarang.getDate();
          return (
            <div
              key={tgl}
              className={`min-h-28 rounded-lg border p-2 ${
                iniHariIni
                  ? "border-emerald-500/50 bg-emerald-500/5"
                  : "border-zinc-800 bg-zinc-900/40"
              }`}
            >
              <p
                className={`text-xs font-semibold ${
                  iniHariIni ? "text-emerald-400" : "text-zinc-400"
                }`}
              >
                {tgl}
              </p>
              <div className="mt-1 space-y-1">
                {hariIni.slice(0, 3).map((it) => (
                  <Link
                    key={it.id}
                    href={`/konten/${it.id}`}
                    title={`${it.judul} — ${PLATFORM_LABEL[it.platform]} (${KONTEN_STATUS_LABEL[it.status]})`}
                    className={`block truncate rounded px-1.5 py-0.5 text-left text-[11px] ${CHIP[it.status]}`}
                  >
                    {it.judul}
                  </Link>
                ))}
                {hariIni.length > 3 && (
                  <p className="px-1.5 text-[11px] text-zinc-500">
                    +{hariIni.length - 3} lagi
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {KONTEN_STATUS.map((s) => (
          <span key={s} className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span className={`inline-block h-2.5 w-2.5 rounded ${CHIP[s]}`} />
            {KONTEN_STATUS_LABEL[s]}
          </span>
        ))}
      </div>
    </div>
  );
}
