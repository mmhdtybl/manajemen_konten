import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PLATFORM_LABEL, type Platform } from "@/lib/types";
import { KONTEN_STATUS, type KontenStatus } from "@/lib/workflow";
import StatusBadge from "../status-badge";

export default async function DashboardPage() {
  const supabase = await createClient();

  const [{ data: contents }, { data: stages }] = await Promise.all([
    supabase
      .from("contents")
      .select("id, judul, platform, status, jadwal")
      .order("created_at", { ascending: false }),
    supabase.from("content_stages").select("content_id, status"),
  ]);

  const list = (contents ?? []) as {
    id: string;
    judul: string;
    platform: Platform;
    status: KontenStatus;
    jadwal: string | null;
  }[];
  const stageList = (stages ?? []) as { content_id: string; status: string }[];

  const hitung = (s: KontenStatus) => list.filter((c) => c.status === s).length;
  const kartu = [
    { label: "Total Konten", value: list.length, warna: "text-zinc-100" },
    { label: "Draft", value: hitung("draft"), warna: "text-zinc-400" },
    { label: "Produksi", value: hitung("produksi"), warna: "text-sky-400" },
    { label: "Terjadwal", value: hitung("terjadwal"), warna: "text-amber-400" },
    { label: "Terbit", value: hitung("terbit"), warna: "text-emerald-400" },
  ];

  const progressPerKonten = new Map<string, { done: number; total: number }>();
  for (const s of stageList) {
    const cur = progressPerKonten.get(s.content_id) ?? { done: 0, total: 0 };
    cur.total += 1;
    if (s.status === "done") cur.done += 1;
    progressPerKonten.set(s.content_id, cur);
  }

  const diproduksi = list
    .filter((c) => c.status === "produksi")
    .map((c) => ({ ...c, progress: progressPerKonten.get(c.id) ?? { done: 0, total: 5 } }))
    .sort((a, b) => a.progress.done / (a.progress.total || 1) - b.progress.done / (b.progress.total || 1))
    .slice(0, 5);

  const berikutnya = list
    .filter((c) => c.status === "terjadwal" && c.jadwal)
    .sort((a, b) => (a.jadwal ?? "").localeCompare(b.jadwal ?? ""))
    .slice(0, 5);

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Ringkasan</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Pantau produksi dan jadwal tayang konten kamu.
          </p>
        </div>
        <Link
          href="/konten/baru"
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
        >
          + Konten Baru
        </Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {kartu.map((k) => (
          <div key={k.label} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
            <p className="text-sm text-zinc-400">{k.label}</p>
            <p className={`mt-2 text-3xl font-bold ${k.warna}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Sedang Diproduksi</h2>
            <Link href="/produksi" className="text-xs text-emerald-400 hover:text-emerald-300">
              Lihat semua
            </Link>
          </div>
          {diproduksi.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">
              Tidak ada konten yang sedang diproduksi.
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {diproduksi.map((c) => {
                const pct = Math.round((c.progress.done / (c.progress.total || 1)) * 100);
                return (
                  <li key={c.id}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <Link
                        href={`/konten/${c.id}`}
                        className="truncate hover:text-emerald-400"
                      >
                        {c.judul}
                      </Link>
                      <span className="shrink-0 text-xs text-zinc-500">
                        {c.progress.done}/{c.progress.total} tahap
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-zinc-800">
                      <div
                        className="h-1.5 rounded-full bg-emerald-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Jadwal Berikutnya</h2>
            <Link href="/kalender" className="text-xs text-emerald-400 hover:text-emerald-300">
              Kalender
            </Link>
          </div>
          {berikutnya.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">Belum ada konten terjadwal.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {berikutnya.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 text-sm">
                  <Link href={`/konten/${c.id}`} className="truncate hover:text-emerald-400">
                    {c.judul}
                  </Link>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                      {PLATFORM_LABEL[c.platform]}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {c.jadwal
                        ? new Date(c.jadwal).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <h2 className="font-semibold">Status Konten</h2>
        <div className="mt-4 flex flex-wrap gap-4">
          {KONTEN_STATUS.map((s) => (
            <div key={s} className="flex items-center gap-2 text-sm text-zinc-400">
              <StatusBadge status={s} />
              <span>{hitung(s)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
