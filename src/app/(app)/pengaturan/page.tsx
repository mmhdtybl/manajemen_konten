import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PengaturanClient from "./pengaturan-client";

export default async function PengaturanPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .single();

  return (
    <PengaturanClient
      email={user.email ?? ""}
      nama={profile?.display_name ?? ""}
      terdaftar={user.created_at ?? ""}
    />
  );
}
