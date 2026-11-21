import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getSupabaseAdminClient,
  mapContentFromDb,
  mapAccountFromDb,
  mapPublishLogFromDb,
} from "@/lib/supabase/admin";
import {
  prisma,
  isDatabaseConfigured,
  readLocalStore,
  writeLocalStore,
  PublishLogRecord,
} from "@/lib/prisma";
import { replizPublisher } from "@/lib/publishers/repliz";
import { logEmployeeActivity } from "@/lib/activity-logger";
import { logSystemEvent } from "@/lib/logger";

const PublishRequestSchema = z.object({
  contentItemId: z.string(),
  connectedAccountIds: z
    .array(z.string())
    .min(1, "Pilih minimal 1 akun TikTok atau Shopee tujuan"),
  caption: z.string().min(1, "Caption tidak boleh kosong"),
  title: z.string().optional(),
  scheduledAt: z.string().nullable().optional(),
});

export async function GET() {
  try {
    const store = readLocalStore();
    const localLogs = store.publishLogs.slice(0, 25).map((log) => {
      const content = store.contentItems.find(
        (c) => c.id === log.contentItemId
      );
      const account = store.connectedAccounts.find(
        (a) => a.id === log.connectedAccountId
      );
      return {
        ...log,
        contentItem: content
          ? {
              id: content.id,
              title: content.title,
              thumbnailUrl: content.thumbnailUrl,
            }
          : null,
        connectedAccount: account
          ? {
              id: account.id,
              accountName: account.accountName,
              platform: account.platform,
            }
          : null,
      };
    });

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      const { data: rows, error } = await supabase
        .from("publish_logs")
        .select(
          "*, content_items(id, title, thumbnail_url), connected_accounts(id, account_name, platform)"
        )
        .order("created_at", { ascending: false })
        .limit(25);

      if (!error && rows) {
        const dbLogs = rows.map((r: Record<string, unknown>) => {
          const base = mapPublishLogFromDb(r);
          const cRaw = r.content_items as
            | { id: string; title: string; thumbnail_url: string | null }
            | null
            | undefined;
          const aRaw = r.connected_accounts as
            | { id: string; account_name: string; platform: "TIKTOK" | "SHOPEE" }
            | null
            | undefined;

          return {
            ...base,
            contentItem: cRaw
              ? {
                  id: cRaw.id,
                  title: cRaw.title,
                  thumbnailUrl: cRaw.thumbnail_url,
                }
              : null,
            connectedAccount: aRaw
              ? {
                  id: aRaw.id,
                  accountName: aRaw.account_name,
                  platform: aRaw.platform,
                }
              : null,
          };
        });

        const seenIds = new Set(dbLogs.map((l) => l.id));
        const merged = [
          ...dbLogs,
          ...localLogs.filter((l) => !seenIds.has(l.id)),
        ];

        return NextResponse.json({ logs: merged, provider: "supabase" });
      }
    }

    if (isDatabaseConfigured()) {
      const logs = await prisma.publishLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          contentItem: {
            select: { id: true, title: true, thumbnailUrl: true },
          },
          connectedAccount: {
            select: { id: true, accountName: true, platform: true },
          },
        },
      });
      return NextResponse.json({ logs });
    }

    return NextResponse.json({ logs: localLogs });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memuat riwayat publikasi",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = PublishRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data publish tidak valid" },
        { status: 400 }
      );
    }

    const { contentItemId, connectedAccountIds, caption, title, scheduledAt } =
      parsed.data;

    // 1. Supabase PostgreSQL (@supabase/supabase-js)
    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      const { data: contentRow } = await supabase
        .from("content_items")
        .select("*")
        .eq("id", contentItemId)
        .maybeSingle();

      if (contentRow) {
        const content = mapContentFromDb(contentRow);
        const { data: accountRows } = await supabase
          .from("connected_accounts")
          .select("*")
          .in("id", connectedAccountIds);

        const accounts = (accountRows || []).map(mapAccountFromDb);
        if (!accounts.length) {
          return NextResponse.json(
            { error: "Akun tujuan tidak ditemukan di Supabase" },
            { status: 404 }
          );
        }

        const createdLogs = [];
        let allSuccess = true;
        let isScheduledMode = false;

        for (const acc of accounts) {
          const result = await replizPublisher.publishVideo({
            apiKey: acc.apiKey,
            externalAccountId: acc.externalAccountId,
            platform: acc.platform,
            videoUrl: content.videoUrl,
            title: title || content.title,
            caption,
            scheduledAt: scheduledAt || null,
          });

          if (!result.success) allSuccess = false;
          if (result.status === "PENDING") isScheduledMode = true;

          const { data: insertedLog } = await supabase
            .from("publish_logs")
            .insert({
              content_item_id: content.id,
              connected_account_id: acc.id,
              platform: acc.platform,
              status: result.status,
              scheduled_at: result.scheduledAt || null,
              published_at: result.publishedAt || null,
              response_log: result.rawResponse,
            })
            .select("*")
            .single();

          if (insertedLog) {
            createdLogs.push(mapPublishLogFromDb(insertedLog));
          }
        }

        const nextStatus = !allSuccess
          ? "FAILED"
          : isScheduledMode
          ? "SCHEDULED"
          : "PUBLISHED";

        const { data: updatedContentRow } = await supabase
          .from("content_items")
          .update({
            caption,
            title: title || content.title,
            status: nextStatus,
          })
          .eq("id", content.id)
          .select("*")
          .single();

        return NextResponse.json({
          success: allSuccess,
          contentItem: updatedContentRow
            ? mapContentFromDb(updatedContentRow)
            : content,
          logs: createdLogs,
          provider: "supabase",
        });
      }
    }

    // 2. Fallback Local Store
    const store = readLocalStore();
    const contentIdx = store.contentItems.findIndex(
      (c) => c.id === contentItemId
    );
    if (contentIdx === -1) {
      return NextResponse.json(
        { error: "Konten video tidak ditemukan" },
        { status: 404 }
      );
    }

    const content = store.contentItems[contentIdx];
    const accounts = store.connectedAccounts.filter((a) =>
      connectedAccountIds.includes(a.id)
    );
    if (!accounts.length) {
      return NextResponse.json(
        { error: "Pilih minimal 1 akun TikTok atau Shopee yang aktif" },
        { status: 404 }
      );
    }

    const createdLogs: PublishLogRecord[] = [];
    let allSuccess = true;
    let isScheduledMode = false;
    const nowIso = new Date().toISOString();

    for (const acc of accounts) {
      const result = await replizPublisher.publishVideo({
        apiKey: acc.apiKey,
        externalAccountId: acc.externalAccountId,
        platform: acc.platform,
        videoUrl: content.videoUrl,
        title: title || content.title,
        caption,
        scheduledAt: scheduledAt || null,
      });

      if (!result.success) allSuccess = false;
      if (result.status === "PENDING") isScheduledMode = true;

      const log: PublishLogRecord = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        contentItemId: content.id,
        connectedAccountId: acc.id,
        platform: acc.platform,
        status: result.status,
        scheduledAt: result.scheduledAt || null,
        publishedAt: result.publishedAt || null,
        responseLog: result.rawResponse,
        createdAt: nowIso,
      };
      store.publishLogs.unshift(log);
      createdLogs.push(log);
    }

    store.contentItems[contentIdx] = {
      ...content,
      title: title || content.title,
      caption,
      status: !allSuccess
        ? "FAILED"
        : isScheduledMode
        ? "SCHEDULED"
        : "PUBLISHED",
      updatedAt: nowIso,
    };

    writeLocalStore(store);

    logEmployeeActivity({
      employeeId: "emp_angga",
      actionType: "VIDEO_SCHEDULED",
      title: `${isScheduledMode ? "Menjadwalkan" : "Mempublikasikan"} "${title || content.title}" via Repliz`,
      description: `Angga mendistribusikan video 9:16 ke ${accounts
        .map((a) => `${a.platform} (${a.accountName})`)
        .join(", ")} dengan status ${allSuccess ? "SUCCESS" : "FAILED"}.`,
      status: allSuccess ? "COMPLETED" : "FAILED",
      relatedEntityId: "/storage",
      updateCurrentTask: `Distribusi Repliz: ${title || content.title}`,
    });
    logSystemEvent({
      level: allSuccess ? "INFO" : "ERROR",
      source: "REPLIZ",
      message: `Repliz ${isScheduledMode ? "Schedule" : "Publish"} "${
        title || content.title
      }" ke ${accounts.length} akun (${allSuccess ? "Berhasil" : "Gagal"}).`,
    });

    return NextResponse.json({
      success: allSuccess,
      contentItem: store.contentItems[contentIdx],
      logs: createdLogs,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim konten ke Repliz",
      },
      { status: 500 }
    );
  }
}
