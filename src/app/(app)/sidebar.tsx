"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  Clapperboard,
  LayoutDashboard,
  LogOut,
  Settings,
  Video,
} from "lucide-react";
import { logoutAction } from "../(auth)/actions";

const menu = [
  { href: "/dashboard", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/konten", label: "Konten", icon: Video },
  { href: "/produksi", label: "Produksi", icon: Clapperboard },
  { href: "/kalender", label: "Kalender", icon: Calendar },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

export default function Sidebar({ nama, email }: { nama: string; email: string }) {
  const pathname = usePathname();

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900/50 p-4">
      <Link href="/dashboard" className="mb-8 px-2 text-lg font-bold">
        Manajemen<span className="text-emerald-400">Konten</span>
      </Link>

      <nav className="flex flex-col gap-1">
        {menu.map((m) => {
          const active = pathname === m.href || pathname.startsWith(`${m.href}/`);
          const Icon = m.icon;
          return (
            <Link
              key={m.href}
              href={m.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                active
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              }`}
            >
              <Icon size={16} />
              {m.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-zinc-800 pt-4">
        <p className="truncate px-2 text-sm font-medium text-zinc-200">
          {nama || email}
        </p>
        <p className="truncate px-2 text-xs text-zinc-500">{email}</p>
        <form action={logoutAction}>
          <button
            type="submit"
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:border-red-500/50 hover:text-red-400"
          >
            <LogOut size={14} />
            Logout
          </button>
        </form>
      </div>
    </aside>
  );
}
