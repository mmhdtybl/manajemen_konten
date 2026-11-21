import type { KontenStatus } from "./workflow";
import type { StageStatus } from "./stages";

export type { KontenStatus, StageStatus };

export type Platform = "tiktok" | "instagram" | "youtube" | "shopee";

export const PLATFORMS: readonly Platform[] = ["tiktok", "instagram", "youtube", "shopee"];

export const PLATFORM_LABEL: Record<Platform, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  youtube: "YouTube",
  shopee: "Shopee",
};

/** Baris tabel public.contents. */
export interface ContentRow {
  id: string;
  user_id: string;
  judul: string;
  deskripsi: string;
  platform: Platform;
  status: KontenStatus;
  jadwal: string | null;
  link_affiliate: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

/** Baris tabel public.content_stages. */
export interface ContentStageRow {
  id: string;
  content_id: string;
  user_id: string;
  stage_key: string;
  urutan: number;
  status: StageStatus;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Hasil eksekusi server action bentuk sederhana (form auth & CRUD). */
export interface ActionState {
  error?: string;
  message?: string;
}
