"use client";

import { useActionState } from "react";
import { gantiPasswordAction, updateProfilAction } from "../actions";
import type { ActionState } from "@/lib/types";

function Pesan({ state }: { state: ActionState }) {
  if (state.error)
    return (
      <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
        {state.error}
      </p>
    );
  if (state.message)
    return (
      <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
        {state.message}
      </p>
    );
  return null;
}

const inputCls =
  "mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500";

export default function PengaturanClient({
  email,
  nama,
  terdaftar,
}: {
  email: string;
  nama: string;
  terdaftar: string;
}) {
  const [profilState, profilAction, profilPending] = useActionState<ActionState, FormData>(
    updateProfilAction,
    {}
  );
  const [pwState, pwAction, pwPending] = useActionState<ActionState, FormData>(
    gantiPasswordAction,
    {}
  );

  return (
    <div>
      <h1 className="text-2xl font-semibold">Pengaturan</h1>
      <p className="mt-1 text-sm text-zinc-400">Kelola data akun kamu.</p>

      <div className="mt-6 grid max-w-3xl gap-6">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h2 className="font-semibold">Informasi Akun</h2>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex gap-2">
              <dt className="w-32 text-zinc-500">Email</dt>
              <dd className="text-zinc-200">{email}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-32 text-zinc-500">Terdaftar</dt>
              <dd className="text-zinc-200">
                {terdaftar
                  ? new Date(terdaftar).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })
                  : "—"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h2 className="font-semibold">Nama Tampilan</h2>
          <form action={profilAction} className="mt-4">
            <label className="block text-sm text-zinc-300" htmlFor="nama">
              Nama
            </label>
            <input
              id="nama"
              name="nama"
              required
              maxLength={80}
              defaultValue={nama}
              placeholder="Nama yang tampil di sidebar"
              className={inputCls}
            />
            <div className="mt-3">
              <Pesan state={profilState} />
            </div>
            <button
              type="submit"
              disabled={profilPending}
              className="mt-3 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {profilPending ? "Menyimpan..." : "Simpan Nama"}
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h2 className="font-semibold">Ganti Password</h2>
          <form action={pwAction} className="mt-4 space-y-3">
            <div>
              <label className="block text-sm text-zinc-300" htmlFor="password">
                Password baru
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                className={inputCls}
                placeholder="Minimal 6 karakter"
              />
            </div>
            <div>
              <label className="block text-sm text-zinc-300" htmlFor="ulangi">
                Ulangi password baru
              </label>
              <input
                id="ulangi"
                name="ulangi"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                className={inputCls}
                placeholder="Ketik ulang password"
              />
            </div>
            <Pesan state={pwState} />
            <button
              type="submit"
              disabled={pwPending}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {pwPending ? "Menyimpan..." : "Ganti Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
