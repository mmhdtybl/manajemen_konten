"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, CircleDot, Trash2 } from "lucide-react";
import {
  hapusKontenAction,
  jadwalkanAction,
  mulaiProduksiAction,
  produksiUlangAction,
  selesaikanTahapAction,
  tandaiGagalAction,
  tarikKeProduksiAction,
  terbitkanAction,
  updateKontenAction,
} from "../actions";
import KontenForm from "../konten-form";
import StatusBadge from "../../status-badge";
import { PLATFORM_LABEL, type ActionState, type ContentRow, type ContentStageRow } from "@/lib/types";
import { scheduleBlockers, KONTEN_STATUS_LABEL } from "@/lib/workflow";
import { STAGES, STAGE_STATUS_LABEL } from "@/lib/stages";

type AksiJenis =
  | "mulai"
  | "selesai"
  | "jadwalkan"
  | "tarik"
  | "terbit"
  | "gagal"
  | "ulang";

async function jalankanAksi(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("id") ?? "");
  const jenis = String(fd.get("aksi") ?? "") as AksiJenis;
  if (!id) return { error: "Konten tidak ditemukan." };

  switch (jenis) {
    case "mulai":
      return mulaiProduksiAction(id);
    case "selesai":
      return selesaikanTahapAction(id);
    case "jadwalkan":
      return jadwalkanAction(id);
    case "tarik":
      return tarikKeProduksiAction(id);
    case "terbit":
      return terbitkanAction(id);
    case "gagal":
      return tandaiGagalAction(id);
    case "ulang":
      return produksiUlangAction(id);
    default:
      return { error: "Aksi tidak dikenal." };
  }
}

function TombolAksi({
  jenis,
  id,
  label,
  formAction,
  pending,
  disabled,
  utama,
  bahaya,
  hint,
}: {
  jenis: AksiJenis;
  id: string;
  label: string;
  formAction: (fd: FormData) => void;
  pending: boolean;
  disabled?: boolean;
  utama?: boolean;
  bahaya?: boolean;
  hint?: string;
}) {
  const gaya = utama
    ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
    : bahaya
      ? "border border-red-500/40 text-red-400 hover:bg-red-500/10"
      : "border border-zinc-700 text-zinc-300 hover:border-zinc-500";
  return (
    <form action={formAction} title={hint}>
      <input type="hidden" name="aksi" value={jenis} />
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending || disabled}
        className={`rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50 ${gaya}`}
      >
        {label}
      </button>
    </form>
  );
}

function HapusKonten({ id }: { id: string }) {
  const [pending, setPending] = useState(false);
  return (
    <form
      action={async (fd) => {
        if (!window.confirm("Hapus konten beserta seluruh tahapannya?")) return;
        setPending(true);
        await hapusKontenAction(String(fd.get("id")));
        setPending(false);
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="flex items-center gap-2 rounded-lg border border-red-500/40 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50"
      >
        <Trash2 size={14} />
        {pending ? "Menghapus..." : "Hapus Konten"}
      </button>
    </form>
  );
}

const IKON = {
  done: CheckCircle2,
  in_progress: CircleDot,
  pending: Circle,
} as const;

const IKON_WARNA = {
  done: "text-emerald-400",
  in_progress: "text-sky-400",
  pending: "text-zinc-600",
} as const;

export default function DetailClient({
  konten,
  stages,
}: {
  konten: ContentRow;
  stages: ContentStageRow[];
}) {
  const [state, aksiForm, pending] = useActionState<ActionState, FormData>(jalankanAksi, {});

  const selesaiSemua = stages.length > 0 && stages.every((s) => s.status === "done");
  const adaBerjalan = stages.some((s) => s.status === "in_progress");
  const blockers = scheduleBlockers({ jadwal: konten.jadwal }, stages);
  const tahapSelesai = stages.filter((s) => s.status === "done").length;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{konten.judul}</h1>
            <StatusBadge status={konten.status} />
            <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
              {PLATFORM_LABEL[konten.platform]}
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-500">
            Dibuat{" "}
            {new Date(konten.created_at).toLocaleString("id-ID", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
            {konten.jadwal && (
              <>
                {" · Jadwal tayang "}
                {new Date(konten.jadwal).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </>
            )}
          </p>
        </div>
        <HapusKonten id={konten.id} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* ── Kolom kiri: tahapan produksi ─────────────────────────── */}
        <div className="space-y-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Tahapan Produksi</h2>
              <span className="text-sm text-zinc-400">
                {tahapSelesai}/{stages.length} selesai
              </span>
            </div>

            <ol className="mt-4 space-y-3">
              {stages.map((s) => {
                const label =
                  STAGES.find((x) => x.key === s.stage_key)?.label ?? s.stage_key;
                const Icon = IKON[s.status];
                return (
                  <li
                    key={s.id}
                    className={`flex items-center gap-3 rounded-lg border p-3 ${
                      s.status === "in_progress"
                        ? "border-sky-500/40 bg-sky-500/5"
                        : "border-zinc-800"
                    }`}
                  >
                    <Icon size={20} className={IKON_WARNA[s.status]} />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{label}</p>
                      <p className="text-xs text-zinc-500">
                        {STAGE_STATUS_LABEL[s.status]}
                        {s.due_date &&
                          ` · Tenggat ${new Date(`${s.due_date}T00:00:00`).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                          })}`}
                        {s.completed_at &&
                          ` · Selesai ${new Date(s.completed_at).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
            <h2 className="font-semibold">Edit Konten</h2>
            <div className="mt-4">
              <KontenForm
                action={updateKontenAction}
                submitLabel="Simpan Perubahan"
                initial={{
                  id: konten.id,
                  judul: konten.judul,
                  deskripsi: konten.deskripsi,
                  platform: konten.platform,
                  jadwal: konten.jadwal,
                  link_affiliate: konten.link_affiliate,
                  tags: konten.tags,
                }}
              />
            </div>
          </div>
        </div>

        {/* ── Kolom kanan: kendali status ──────────────────────────── */}
        <div className="h-fit space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h2 className="font-semibold">Kendali Status</h2>

          {state.error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {state.error}
            </p>
          )}
          {state.message && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
              {state.message}
            </p>
          )}

          <div className="flex flex-col gap-2">
            {konten.status === "draft" && (
              <TombolAksi
                jenis="mulai"
                id={konten.id}
                label="Mulai Produksi"
                formAction={aksiForm}
                pending={pending}
                utama
                hint="Mulai tahap Drafting"
              />
            )}

            {konten.status === "produksi" && (
              <>
                <TombolAksi
                  jenis="selesai"
                  id={konten.id}
                  label="Tandai Tahap Selesai"
                  formAction={aksiForm}
                  pending={pending}
                  disabled={!adaBerjalan}
                  utama
                  hint={
                    adaBerjalan
                      ? "Selesaikan tahap berjalan"
                      : "Tidak ada tahap yang berjalan"
                  }
                />
                {!selesaiSemua && (
                  <p className="text-xs text-zinc-500">
                    Selesaikan seluruh tahap untuk membuka tombol jadwal.
                  </p>
                )}
                <TombolAksi
                  jenis="jadwalkan"
                  id={konten.id}
                  label="Jadwalkan Tayang"
                  formAction={aksiForm}
                  pending={pending}
                  disabled={!selesaiSemua || blockers.length > 0}
                  hint={blockers.join(" ") || "Pindahkan ke status terjadwal"}
                />
                {selesaiSemua && blockers.length > 0 && (
                  <ul className="list-inside list-disc text-xs text-amber-400">
                    {blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
              </>
            )}

            {konten.status === "terjadwal" && (
              <>
                <TombolAksi
                  jenis="terbit"
                  id={konten.id}
                  label="Terbitkan Sekarang"
                  formAction={aksiForm}
                  pending={pending}
                  utama
                />
                <TombolAksi
                  jenis="tarik"
                  id={konten.id}
                  label="Tarik ke Produksi"
                  formAction={aksiForm}
                  pending={pending}
                />
                <TombolAksi
                  jenis="gagal"
                  id={konten.id}
                  label="Tandai Gagal"
                  formAction={aksiForm}
                  pending={pending}
                  bahaya
                />
                <p className="text-xs text-zinc-500">
                  Jadwal lewat — konten otomatis diterbitkan saat aplikasi dibuka.
                </p>
              </>
            )}

            {konten.status === "gagal" && (
              <>
                <TombolAksi
                  jenis="ulang"
                  id={konten.id}
                  label="Produksi Ulang"
                  formAction={aksiForm}
                  pending={pending}
                  utama
                  hint="Buka kembali tahap Upload"
                />
                <TombolAksi
                  jenis="jadwalkan"
                  id={konten.id}
                  label="Jadwalkan Ulang"
                  formAction={aksiForm}
                  pending={pending}
                  disabled={blockers.length > 0}
                  hint={blockers.join(" ")}
                />
              </>
            )}

            {konten.status === "terbit" && (
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
                Konten sudah terbit. Status ini bersifat final.
              </p>
            )}
          </div>

          <div className="border-t border-zinc-800 pt-4 text-xs text-zinc-500">
            <p>
              Status: <span className="text-zinc-300">{KONTEN_STATUS_LABEL[konten.status]}</span>
            </p>
            <p className="mt-1">
              Tahap berjalan:{" "}
              <span className="text-zinc-300">
                {stages.find((s) => s.status === "in_progress")?.stage_key ?? "—"}
              </span>
            </p>
            {konten.link_affiliate && (
              <p className="mt-1 truncate">
                Tautan:{" "}
                <a
                  href={konten.link_affiliate}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 hover:underline"
                >
                  {konten.link_affiliate}
                </a>
              </p>
            )}
            {konten.tags.length > 0 && (
              <p className="mt-1">Tags: {konten.tags.map((t) => `#${t}`).join(" ")}</p>
            )}
          </div>

          <div className="border-t border-zinc-800 pt-4">
            <Link href="/konten" className="text-sm text-emerald-400 hover:text-emerald-300">
              ← Kembali ke daftar konten
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
