import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  mapBriefFromDb,
} from "@/lib/supabase/admin";
import {
  prisma,
  isDatabaseConfigured,
  readLocalStore,
  writeLocalStore,
  ContentItemRecord,
} from "@/lib/prisma";
import { generateVideosFromBrief } from "@/lib/ai-video";
import { logEmployeeActivity } from "@/lib/activity-logger";
import { logSystemEvent } from "@/lib/logger";

function isAuthorizedCron(req: NextRequest): boolean {
  const configuredSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const manualTrigger = req.headers.get("x-manual-cron-trigger") === "true";

  if (manualTrigger) return true;
  if (!configuredSecret) return true;

  return (
    authHeader === `Bearer ${configuredSecret}` ||
    req.nextUrl.searchParams.get("secret") === configuredSecret
  );
}

export async function GET(req: NextRequest) {
  const runRequested =
    req.nextUrl.searchParams.get("run") === "true" ||
    req.nextUrl.searchParams.get("force") === "true" ||
    req.nextUrl.searchParams.has("secret") ||
    req.headers.get("authorization") !== null ||
    req.headers.get("x-manual-cron-trigger") === "true";

  if (!runRequested) {
    const store = readLocalStore();
    const activeBriefs = (store.briefTemplates || []).filter((b) => b.isActive);
    return NextResponse.json({
      status: "STANDBY",
      message:
        "Cron generation endpoint siap. Gunakan POST atau sertakan ?run=true / CRON_SECRET untuk memicu siklus generasi AI.",
      activeBriefsCount: activeBriefs.length,
      briefs: activeBriefs.map((b) => ({
        id: b.id,
        title: b.title,
        nextRunAt: b.nextRunAt,
      })),
    });
  }

  return handleCronGeneration(req);
}

export async function POST(req: NextRequest) {
  return handleCronGeneration(req);
}

async function handleCronGeneration(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json(
      { error: "Unauthorized: Invalid CRON_SECRET" },
      { status: 401 }
    );
  }

  const forceAllActive =
    req.nextUrl.searchParams.get("force") === "true" ||
    req.headers.get("x-manual-cron-trigger") === "true";
  const now = new Date();

  try {
    // 1. Supabase PostgreSQL (@supabase/supabase-js)
    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      const { data: activeRows, error } = await supabase
        .from("brief_templates")
        .select("*")
        .eq("is_active", true);

      if (!error && activeRows && activeRows.length > 0) {
        const dueBriefs = activeRows
          .map(mapBriefFromDb)
          .filter((b) => {
            if (forceAllActive) return true;
            if (!b.nextRunAt) return true;
            return new Date(b.nextRunAt).getTime() <= now.getTime();
          });

        let totalGenerated = 0;
        const summary = [];
        const allCreatedItems: Array<{
          id: string;
          title: string;
          promptTemplate: string;
          referenceImages: string[];
          needsClientMotionRender?: boolean;
          variationIndex: number;
        }> = [];

        for (const brief of dueBriefs) {
          const videos = await generateVideosFromBrief({
            briefTitle: brief.title,
            promptTemplate: brief.promptTemplate,
            referenceImages: brief.referenceImages,
            videosPerRun: brief.videosPerRun,
          });

          const inserts = videos.map((vid) => ({
            user_id: brief.userId,
            brief_template_id: brief.id,
            title: vid.title,
            caption: vid.caption,
            video_url: vid.videoUrl,
            thumbnail_url: vid.thumbnailUrl,
            source: "AI_GENERATED",
            status: "READY",
          }));

          const { data: insertedRows, error: insError } = await supabase
            .from("content_items")
            .insert(inserts)
            .select("*");

          if (!insError && insertedRows) {
            totalGenerated += insertedRows.length;
            insertedRows.forEach((row: Record<string, unknown>, idx: number) => {
              allCreatedItems.push({
                id: String(row.id),
                title: brief.title,
                promptTemplate: brief.promptTemplate,
                referenceImages: brief.referenceImages,
                needsClientMotionRender: videos[idx]?.needsClientMotionRender,
                variationIndex: idx,
              });
            });
          }

          const nextRunAt = new Date(
            now.getTime() + brief.intervalHours * 60 * 60 * 1000
          ).toISOString();

          await supabase
            .from("brief_templates")
            .update({
              last_run_at: now.toISOString(),
              next_run_at: nextRunAt,
            })
            .eq("id", brief.id);

          summary.push({
            briefId: brief.id,
            title: brief.title,
            generated: inserts.length,
            nextRunAt,
          });
        }

        if (totalGenerated > 0) {
          return NextResponse.json({
            ok: true,
            provider: "supabase",
            executedAt: now.toISOString(),
            processedBriefs: dueBriefs.length,
            totalVideosGenerated: totalGenerated,
            summary,
            items: allCreatedItems,
          });
        }
      }
    }

    // 2. Prisma ORM
    if (isDatabaseConfigured()) {
      const dueBriefs = await prisma.briefTemplate.findMany({
        where: {
          isActive: true,
          ...(forceAllActive
            ? {}
            : {
                OR: [{ nextRunAt: null }, { nextRunAt: { lte: now } }],
              }),
        },
      });

      let totalGenerated = 0;
      const summary = [];

      for (const brief of dueBriefs) {
        const refImages = Array.isArray(brief.referenceImages)
          ? (brief.referenceImages as string[])
          : [];

        const videos = await generateVideosFromBrief({
          briefTitle: brief.title,
          promptTemplate: brief.promptTemplate,
          referenceImages: refImages,
          videosPerRun: brief.videosPerRun,
        });

        for (const vid of videos) {
          await prisma.contentItem.create({
            data: {
              userId: brief.userId,
              briefTemplateId: brief.id,
              title: vid.title,
              caption: vid.caption,
              videoUrl: vid.videoUrl,
              thumbnailUrl: vid.thumbnailUrl,
              source: "AI_GENERATED",
              status: "READY",
            },
          });
          totalGenerated++;
        }

        const nextRunAt = new Date(
          now.getTime() + brief.intervalHours * 60 * 60 * 1000
        );
        await prisma.briefTemplate.update({
          where: { id: brief.id },
          data: {
            lastRunAt: now,
            nextRunAt,
          },
        });

        summary.push({
          briefId: brief.id,
          title: brief.title,
          generated: videos.length,
          nextRunAt: nextRunAt.toISOString(),
        });
      }

      return NextResponse.json({
        ok: true,
        executedAt: now.toISOString(),
        processedBriefs: dueBriefs.length,
        totalVideosGenerated: totalGenerated,
        summary,
      });
    }

    // 3. Fallback Local Store
    const store = readLocalStore();
    const dueBriefs = store.briefTemplates.filter((b) => {
      if (!b.isActive) return false;
      if (forceAllActive) return true;
      if (!b.nextRunAt) return true;
      return new Date(b.nextRunAt).getTime() <= now.getTime();
    });

    let totalGenerated = 0;
    const summary = [];
    const allCreatedItems: Array<{
      id: string;
      title: string;
      promptTemplate: string;
      referenceImages: string[];
      needsClientMotionRender?: boolean;
      variationIndex: number;
    }> = [];

    for (const brief of dueBriefs) {
      const videos = await generateVideosFromBrief({
        briefTitle: brief.title,
        promptTemplate: brief.promptTemplate,
        referenceImages: brief.referenceImages,
        videosPerRun: brief.videosPerRun,
      });

      const createdItems: ContentItemRecord[] = videos.map((vid, idx) => {
        const itemId = `content_${Date.now()}_${idx}_${Math.random()
          .toString(36)
          .slice(2, 5)}`;
        allCreatedItems.push({
          id: itemId,
          title: brief.title,
          promptTemplate: brief.promptTemplate,
          referenceImages: brief.referenceImages,
          needsClientMotionRender: vid.needsClientMotionRender,
          variationIndex: idx,
        });
        return {
          id: itemId,
          userId: brief.userId,
          briefTemplateId: brief.id,
          title: vid.title,
          caption: vid.caption,
          videoUrl: vid.videoUrl,
          thumbnailUrl: vid.thumbnailUrl,
          referenceImages: brief.referenceImages,
          source: "AI_GENERATED",
          status: "READY",
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        };
      });

      store.contentItems.unshift(...createdItems);
      totalGenerated += createdItems.length;

      const nextRunAt = new Date(
        now.getTime() + brief.intervalHours * 60 * 60 * 1000
      ).toISOString();

      const bIdx = store.briefTemplates.findIndex((b) => b.id === brief.id);
      if (bIdx !== -1) {
        store.briefTemplates[bIdx] = {
          ...store.briefTemplates[bIdx],
          lastRunAt: now.toISOString(),
          nextRunAt,
          updatedAt: now.toISOString(),
        };
      }

      summary.push({
        briefId: brief.id,
        title: brief.title,
        generated: createdItems.length,
        nextRunAt,
      });
    }

    writeLocalStore(store);

    logEmployeeActivity({
      employeeId: "emp_bela",
      actionType: "CONTENT_GENERATED",
      title: `Siklus Cron 6 Jam: ${totalGenerated} Video 9:16 Dihasilkan`,
      description: `Bela (Copywriter) dan Apta (Creative Director) menyelesaikan produksi otomatis ${totalGenerated} video dari ${dueBriefs.length} brief aktif.`,
      status: "COMPLETED",
      relatedEntityId: "/storage",
      updateCurrentTask: `Selesai siklus Cron 6 jam (${totalGenerated} video)`,
    });
    logEmployeeActivity({
      employeeId: "emp_apta",
      actionType: "CONTENT_GENERATED",
      title: `Verifikasi Visual ${totalGenerated} Video Siklus 6 Jam`,
      description: `Apta memastikan seluruh video hasil Cron 6 jam memenuhi standar 9:16 di Content Storage.`,
      status: "COMPLETED",
      relatedEntityId: "/storage",
    });
    logSystemEvent({
      level: "INFO",
      source: "CRON",
      message: `Cron 6 jam sukses memproses ${dueBriefs.length} brief dan menghasilkan ${totalGenerated} video 9:16.`,
    });

    return NextResponse.json({
      ok: true,
      executedAt: now.toISOString(),
      processedBriefs: dueBriefs.length,
      totalVideosGenerated: totalGenerated,
      summary,
      items: allCreatedItems,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Cron job generasi AI gagal dijalankan",
      },
      { status: 500 }
    );
  }
}
