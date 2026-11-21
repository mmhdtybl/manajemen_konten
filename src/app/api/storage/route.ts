import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getSupabaseAdminClient,
  mapContentFromDb,
  mapPublishLogFromDb,
} from "@/lib/supabase/admin";
import {
  prisma,
  isDatabaseConfigured,
  readLocalStore,
  writeLocalStore,
} from "@/lib/prisma";

const UpdateContentSchema = z.object({
  id: z.string(),
  title: z.string().min(2, "Judul minimal 2 karakter").optional(),
  caption: z.string().optional(),
  videoUrl: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  status: z
    .enum(["PROCESSING", "READY", "SCHEDULED", "PUBLISHED", "FAILED"])
    .optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const source = searchParams.get("source");
    const status = searchParams.get("status");
    const q = searchParams.get("q")?.toLowerCase().trim() || "";

    const store = readLocalStore();
    const localItems = store.contentItems.map((item) => {
      const brief = store.briefTemplates.find(
        (b) => b.id === item.briefTemplateId
      );
      const logs = store.publishLogs
        .filter((l) => l.contentItemId === item.id)
        .map((l) => {
          const acc = store.connectedAccounts.find(
            (a) => a.id === l.connectedAccountId
          );
          return {
            ...l,
            connectedAccount: acc
              ? { accountName: acc.accountName, platform: acc.platform }
              : null,
          };
        });

      return {
        ...item,
        referenceImages:
          item.referenceImages && item.referenceImages.length > 0
            ? item.referenceImages
            : brief?.referenceImages || [],
        briefTemplate: brief ? { id: brief.id, title: brief.title } : null,
        publishLogs: logs,
      };
    });

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      let query = supabase
        .from("content_items")
        .select(
          "*, brief_templates(id, title, reference_images), publish_logs(*, connected_accounts(account_name, platform))"
        )
        .order("created_at", { ascending: false });

      if (source) query = query.eq("source", source);
      if (status) query = query.eq("status", status);

      const { data: rows, error } = await query;
      if (!error && rows) {
        const dbMapped = rows.map((row: Record<string, unknown>) => {
          const base = mapContentFromDb(row);
          const briefRaw = row.brief_templates as
            | { id: string; title: string; reference_images?: string[] }
            | null
            | undefined;
          const logsRaw = Array.isArray(row.publish_logs)
            ? (row.publish_logs as Record<string, unknown>[])
            : [];

          return {
            ...base,
            referenceImages: Array.isArray(briefRaw?.reference_images)
              ? briefRaw.reference_images
              : [],
            briefTemplate: briefRaw
              ? { id: briefRaw.id, title: briefRaw.title }
              : null,
            publishLogs: logsRaw.map((l) => {
              const accRaw = l.connected_accounts as
                | { account_name: string; platform: "TIKTOK" | "SHOPEE" }
                | null
                | undefined;
              return {
                ...mapPublishLogFromDb(l),
                connectedAccount: accRaw
                  ? {
                      accountName: accRaw.account_name,
                      platform: accRaw.platform,
                    }
                  : null,
              };
            }),
          };
        });

        const seenIds = new Set(dbMapped.map((i) => i.id));
        const combined = [
          ...dbMapped,
          ...localItems.filter((i) => !seenIds.has(i.id)),
        ].filter((item) => {
          if (source && item.source !== source) return false;
          if (status && item.status !== status) return false;
          if (
            q &&
            !item.title.toLowerCase().includes(q) &&
            !item.caption.toLowerCase().includes(q)
          ) {
            return false;
          }
          return true;
        });

        return NextResponse.json({ items: combined, provider: "supabase" });
      }
    }

    if (isDatabaseConfigured()) {
      const items = (await prisma.contentItem.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          briefTemplate: { select: { id: true, title: true } },
          publishLogs: {
            orderBy: { createdAt: "desc" },
            include: {
              connectedAccount: {
                select: { accountName: true, platform: true },
              },
            },
          },
        },
      })) as Array<Record<string, unknown>>;
      return NextResponse.json({ items });
    }

    const enriched = localItems.filter((item) => {
      if (source && item.source !== source) return false;
      if (status && item.status !== status) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.caption.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return NextResponse.json({ items: enriched });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memuat penyimpanan konten",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = UpdateContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data tidak valid" },
        { status: 400 }
      );
    }

    const { id, ...updates } = parsed.data;

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      const dbUpdates: Record<string, unknown> = {};
      if (updates.title !== undefined) dbUpdates.title = updates.title;
      if (updates.caption !== undefined) dbUpdates.caption = updates.caption;
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.videoUrl !== undefined) dbUpdates.video_url = updates.videoUrl;
      if (updates.thumbnailUrl !== undefined)
        dbUpdates.thumbnail_url = updates.thumbnailUrl;

      const { data: updatedRow, error } = await supabase
        .from("content_items")
        .update(dbUpdates)
        .eq("id", id)
        .select("*")
        .single();

      if (!error && updatedRow) {
        return NextResponse.json({
          item: mapContentFromDb(updatedRow),
          provider: "supabase",
        });
      }
    }

    if (isDatabaseConfigured()) {
      const updated = await prisma.contentItem.update({
        where: { id },
        data: updates,
      });
      return NextResponse.json({ item: updated });
    }

    const store = readLocalStore();
    const idx = store.contentItems.findIndex((c) => c.id === id);
    if (idx === -1) {
      return NextResponse.json(
        { error: "Konten tidak ditemukan" },
        { status: 404 }
      );
    }

    store.contentItems[idx] = {
      ...store.contentItems[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    writeLocalStore(store);
    return NextResponse.json({ item: store.contentItems[idx] });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal memperbarui konten",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "ID konten diperlukan" },
        { status: 400 }
      );
    }

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      await supabase.from("content_items").delete().eq("id", id);
    }

    const store = readLocalStore();
    store.contentItems = store.contentItems.filter((c) => c.id !== id);
    store.publishLogs = store.publishLogs.filter((l) => l.contentItemId !== id);
    writeLocalStore(store);

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal menghapus konten",
      },
      { status: 500 }
    );
  }
}
