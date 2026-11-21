import { buatKontenAction } from "../actions";
import KontenForm from "../konten-form";

export default function KontenBaruPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold">Konten Baru</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Isi detail konten — 5 tahap produksi akan dibuat otomatis dengan
        tenggat dibagi rata sampai jadwal tayang.
      </p>
      <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
        <KontenForm action={buatKontenAction} submitLabel="Buat Konten" />
      </div>
    </div>
  );
}
