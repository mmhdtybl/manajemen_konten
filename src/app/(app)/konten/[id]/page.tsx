import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ContentRow, ContentStageRow } from "@/lib/types";
import DetailClient from "./detail-client";

export default async function KontenDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: konten }, { data: stages }] = await Promise.all([
    supabase.from("contents").select("*").eq("id", id).single(),
    supabase
      .from("content_stages")
      .select("*")
      .eq("content_id", id)
      .order("urutan", { ascending: true }),
  ]);

  if (!konten) notFound();

  return (
    <DetailClient
      konten={konten as ContentRow}
      stages={(stages ?? []) as ContentStageRow[]}
    />
  );
}
