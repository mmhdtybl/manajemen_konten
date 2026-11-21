import { KONTEN_STATUS_LABEL, type KontenStatus } from "@/lib/workflow";

const STYLE: Record<KontenStatus, string> = {
  draft: "bg-zinc-800 text-zinc-300",
  produksi: "bg-sky-500/15 text-sky-400",
  terjadwal: "bg-amber-500/15 text-amber-400",
  terbit: "bg-emerald-500/15 text-emerald-400",
  gagal: "bg-red-500/15 text-red-400",
};

export default function StatusBadge({ status }: { status: KontenStatus }) {
  return (
    <span className={`whitespace-nowrap rounded px-2 py-0.5 text-xs ${STYLE[status]}`}>
      {KONTEN_STATUS_LABEL[status]}
    </span>
  );
}
