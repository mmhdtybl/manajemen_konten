import { createClient as createSupabaseJsClient, SupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "@/lib/supabase/server";

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  return Boolean(
    url &&
      key &&
      !url.includes("placeholder") &&
      !url.includes("proyek-kamu") &&
      !url.includes("PROYEK-KAMU") &&
      url.startsWith("http")
  );
}

/**
 * Membuat Supabase client untuk Server / API Route.
 * Mengutamakan SUPABASE_SERVICE_ROLE_KEY untuk operasi backend/cron,
 * atau menggunakan session SSR (@supabase/ssr) jika tersedia.
 */
export async function getSupabaseAdminClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured()) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    "";

  if (serviceKey && !serviceKey.includes("placeholder")) {
    return createSupabaseJsClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  try {
    return await createServerSupabase();
  } catch {
    return createSupabaseJsClient(url, anonKey, {
      auth: { persistSession: false },
    });
  }
}

/**
 * Mengambil user_id aktif dari Supabase Auth session, atau fallback ke 'user_default'
 * dan memastikan row user tersebut ada di tabel public.users.
 */
export async function resolveSupabaseUserId(
  supabase: SupabaseClient
): Promise<string> {
  let userId = "user_default";
  let email = "creator@aiplatform.local";
  let name = "AI Content Creator";

  try {
    const { data } = await supabase.auth.getUser();
    if (data?.user) {
      userId = data.user.id;
      email = data.user.email || email;
      name =
        (data.user.user_metadata?.display_name as string) ||
        email.split("@")[0];
    }
  } catch {
    // Gunakan default user
  }

  await supabase.from("users").upsert(
    {
      id: userId,
      email,
      name,
    },
    { onConflict: "id" }
  );

  return userId;
}

// Mapper snake_case (Supabase PostgreSQL) <-> camelCase (Frontend/Prisma)
export function mapBriefFromDb(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id ?? "user_default"),
    title: String(row.title ?? ""),
    promptTemplate: String(row.prompt_template ?? ""),
    referenceImages: Array.isArray(row.reference_images)
      ? (row.reference_images as string[])
      : [],
    videosPerRun: Number(row.videos_per_run ?? 1),
    intervalHours: Number(row.interval_hours ?? 6),
    isActive: Boolean(row.is_active ?? true),
    lastRunAt: row.last_run_at ? String(row.last_run_at) : null,
    nextRunAt: row.next_run_at ? String(row.next_run_at) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export function mapContentFromDb(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id ?? "user_default"),
    briefTemplateId: row.brief_template_id
      ? String(row.brief_template_id)
      : null,
    title: String(row.title ?? ""),
    caption: String(row.caption ?? ""),
    videoUrl: String(row.video_url ?? ""),
    thumbnailUrl: row.thumbnail_url ? String(row.thumbnail_url) : null,
    source: (row.source as "AI_GENERATED" | "MANUAL_UPLOAD") ?? "AI_GENERATED",
    status:
      (row.status as
        | "PROCESSING"
        | "READY"
        | "SCHEDULED"
        | "PUBLISHED"
        | "FAILED") ?? "READY",
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export function mapAccountFromDb(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id ?? "user_default"),
    provider: (row.provider as "REPLIZ" | "CUSTOM") ?? "REPLIZ",
    platform: (row.platform as "TIKTOK" | "SHOPEE") ?? "TIKTOK",
    accountName: String(row.account_name ?? ""),
    apiKey: String(row.api_key ?? ""),
    externalAccountId: String(row.external_account_id ?? ""),
    isConnected: Boolean(row.is_connected ?? true),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export function mapPublishLogFromDb(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    contentItemId: String(row.content_item_id ?? ""),
    connectedAccountId: String(row.connected_account_id ?? ""),
    platform: (row.platform as "TIKTOK" | "SHOPEE") ?? "TIKTOK",
    status: (row.status as "PENDING" | "SUCCESS" | "FAILED") ?? "PENDING",
    scheduledAt: row.scheduled_at ? String(row.scheduled_at) : null,
    publishedAt: row.published_at ? String(row.published_at) : null,
    responseLog:
      typeof row.response_log === "object" && row.response_log !== null
        ? (row.response_log as Record<string, unknown>)
        : {},
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}
