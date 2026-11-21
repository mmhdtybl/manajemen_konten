"use client";

import { useActionState } from "react";
import { PLATFORMS, PLATFORM_LABEL, type ActionState } from "@/lib/types";

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export interface KontenFormNilai {
  id?: string;
  judul: string;
  deskripsi: string;
  platform: string;
  jadwal: string | null;
  link_affiliate: string;
  tags: string[];
}

const kosong: KontenFormNilai = {
  judul: "",
  deskripsi: "",
  platform: "tiktok",
  jadwal: null,
  link_affiliate: "",
  tags: [],
};

export default function KontenForm({
  action,
  initial,
  submitLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  initial?: KontenFormNilai;
  submitLabel: string;
}) {
  const nilai = initial ?? kosong;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});

  return (
    <form action={formAction} className="space-y-4">
      {nilai.id && <input type="hidden" name="id" value={nilai.id} />}

      <div>
        <label className="block text-sm text-zinc-300" htmlFor="judul">
          Judul konten *
        </label>
        <input
          id="judul"
          name="judul"
          required
          maxLength={300}
          defaultValue={nilai.judul}
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          placeholder="Misal: Review Air Fryer Hemat Listrik"
        />
      </div>

      <div>
        <label className="block text-sm text-zinc-300" htmlFor="deskripsi">
          Deskripsi / konsep
        </label>
        <textarea
          id="deskripsi"
          name="deskripsi"
          rows={3}
          defaultValue={nilai.deskripsi}
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          placeholder="Caption, naskah, atau konsep singkat..."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm text-zinc-300" htmlFor="platform">
            Platform *
          </label>
          <select
            id="platform"
            name="platform"
            defaultValue={nilai.platform}
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          >
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {PLATFORM_LABEL[p]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm text-zinc-300" htmlFor="jadwal">
            Jadwal tayang
          </label>
          <input
            id="jadwal"
            name="jadwal"
            type="datetime-local"
            defaultValue={toLocalInput(nilai.jadwal)}
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm text-zinc-300" htmlFor="link_affiliate">
          Link affiliate / tautan
        </label>
        <input
          id="link_affiliate"
          name="link_affiliate"
          defaultValue={nilai.link_affiliate}
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          placeholder="https://s.shopee.co.id/..."
        />
      </div>

      <div>
        <label className="block text-sm text-zinc-300" htmlFor="tags">
          Tags (pisahkan koma)
        </label>
        <input
          id="tags"
          name="tags"
          defaultValue={nilai.tags.join(", ")}
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          placeholder="review, gadget, promo"
        />
      </div>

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

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : submitLabel}
      </button>
    </form>
  );
}
