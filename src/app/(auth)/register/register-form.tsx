"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction } from "../actions";
import type { ActionState } from "@/lib/types";

export default function RegisterForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    registerAction,
    {}
  );

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 block text-center text-lg font-bold">
          Manajemen<span className="text-emerald-400">Konten</span>
        </Link>
        <form
          action={formAction}
          className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 shadow-xl"
        >
          <h1 className="text-xl font-semibold">Daftar Akun</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Buat akun kreator untuk mulai mengelola konten.
          </p>

          <label className="mt-6 block text-sm text-zinc-300" htmlFor="nama">
            Nama tampilan
          </label>
          <input
            id="nama"
            name="nama"
            required
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            placeholder="Misal: Rina Kreator"
            autoComplete="name"
          />

          <label className="mt-4 block text-sm text-zinc-300" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            placeholder="kamu@email.com"
            autoComplete="email"
          />

          <label className="mt-4 block text-sm text-zinc-300" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={6}
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            placeholder="Minimal 6 karakter"
            autoComplete="new-password"
          />

          {state.error && <p className="mt-3 text-sm text-red-400">{state.error}</p>}
          {state.message && (
            <p className="mt-3 text-sm text-emerald-400">{state.message}</p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="mt-6 w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            {pending ? "Memproses..." : "Daftar"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-zinc-500">
          Sudah punya akun?{" "}
          <Link href="/login" className="text-emerald-400 hover:text-emerald-300">
            Login
          </Link>
        </p>
      </div>
    </main>
  );
}
