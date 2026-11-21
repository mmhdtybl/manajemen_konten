import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PLATFORM_LABEL } from "@/lib/types";
import { KONTEN_STATUS, type KontenStatus } from "@/lib/workflow";
import StatusBadge from "../status-badge";
import type { ContentRow } from "@/lib/types";

const STATUS_FILTER: readonly string[] = KONTEN_STATUS;

export default async function KontenPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { q, status } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("contents")
    .select("*")
    .order("created_at", { ascending: false });
  if (status && STATUS_FILTER.includes(status)) query = query.eq("status", status);
  if (q && q.trim()) query = query.ilike("judul", `%${q.trim()}%`);

  const [{ data: contents }, { data: stages }] = await Promise.all([
    query,
    supabase.from("content_stages").select("content_id, status"),
  ]);

  const list = (contents ?? []) as ContentRow[];
  const progress = new Map<string, { done: number; total: number }>();
  for (const s of stages ?? []) {
    const cur = progress.get(s.content_id) ?? { done: 0, total: 0 };
    cur.total += 1;
    if (s.status === "done") cur.done += 1;
    progress.set(s.content_id, cur);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Konten</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {list.length} konten {q || status ? "ditemukan" : "tersimpan"}.
          </p>
        </div>
        <Link
          href="/konten/baru"
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
        >
          + Konten Baru
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <form action="/konten" method="get" className="flex gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Cari judul..."
            className="w-56 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:border-zinc-500"
          >
            Cari
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          <Link
            href="/konten"
            className={`rounded-lg px-3 py-1.5 text-sm ${
              !status
                ? "bg-emerald-500 text-zinc-950"
                : "border border-zinc-700 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Semua
          </Link>
          {KONTEN_STATUS.map((s) => (
            <Link
              key={s}
              href={`/konten?status=${s}`}
              className={`rounded-lg px-3 py-1.5 text-sm ${
                status === s
                  ? "bg-emerald-500 text-zinc-950"
                  : "border border-zinc-700 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {s}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.length === 0 && (
          <p className="col-span-full rounded-xl border border-dashed border-zinc-800 p-10 text-center text-sm text-zinc-500">
            Belum ada konten.{" "}
            <Link href="/konten/baru" className="text-emerald-400 hover:text-emerald-300">
              Buat konten pertama
            </Link>
          </p>
        )}
        {list.map((k) => {
          const prog = progress.get(k.id) ?? { done: 0, total: 5 };
          const pct = Math.round((prog.done / (prog.total || 1)) * 100);
          return (
            <Link
              key={k.id}
              href={`/konten/${k.id}`}
              className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 transition hover:border-emerald-500/40"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{k.judul}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={k.status as KontenStatus} />
                <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                  {PLATFORM_LABEL[k.platform]}
                </span>
                {k.jadwal && (
                  <span className="text-xs text-zinc-500">
                    {new Date(k.jadwal).toLocaleString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-zinc-800">
                  <div
                    className="h-1.5 rounded-full bg-emerald-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-xs text-zinc-500">
                  {prog.done}/{prog.total}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
