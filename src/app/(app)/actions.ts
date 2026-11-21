"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/types";

/**
 * Sweep otomatis: konten berstatus "terjadwal" yang jadwalnya sudah tercapai
 * dipindah ke "terbit". Dipanggil sekali saat aplikasi dibuka (lihat
 * auto-publish.tsx) dan bersifat idempoten — kondisi jadwal ikut diterapkan
 * pada UPDATE, jadi klik/scan ganda tidak pernah mengubah dua kali.
 *
 * Catatan skripsi: pada versi produksi, langkah "terbit" ini memanggil API
 * platform (TikTok/Instagram/dsb). Di sini disimulasikan sebagai perubahan
 * status agar alur state machine tetap utuh dan dapat diuji.
 */
export async function autoPublishAction(): Promise<number> {
  try {
    const supabase = await createClient();
    const now = new Date().toISOString();

    const { data, error } = await supabase
      .from("contents")
      .select("id")
      .eq("status", "terjadwal")
      .lte("jadwal", now);

    if (error || !data || data.length === 0) return 0;

    const { error: updateError } = await supabase
      .from("contents")
      .update({ status: "terbit" })
      .in("id", data.map((d) => d.id))
      .eq("status", "terjadwal")
      .lte("jadwal", now);

    return updateError ? 0 : data.length;
  } catch {
    return 0;
  }
}

export async function updateProfilAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const nama = String(formData.get("nama") ?? "").trim();
    if (!nama) return { error: "Nama tampilan wajib diisi." };
    if (nama.length > 80) return { error: "Nama maksimal 80 karakter." };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: "Sesi berakhir, silakan login ulang." };

    const { error } = await supabase
      .from("profiles")
      .update({ display_name: nama })
      .eq("id", user.id);
    if (error) return { error: error.message };

    revalidatePath("/pengaturan");
    return { message: "Nama tampilan diperbarui." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal memperbarui profil." };
  }
}

export async function gantiPasswordAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    const password = String(formData.get("password") ?? "");
    const ulangi = String(formData.get("ulangi") ?? "");

    if (password.length < 6) return { error: "Password baru minimal 6 karakter." };
    if (password !== ulangi) return { error: "Konfirmasi password tidak cocok." };

    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { error: error.message };

    revalidatePath("/pengaturan");
    return { message: "Password berhasil diganti." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal mengganti password." };
  }
}
