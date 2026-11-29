import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getSupabaseAdminClient,
  resolveSupabaseUserId,
  mapBriefFromDb,
  mapContentFromDb,
} from "@/lib/supabase/admin";
import {
  prisma,
  isDatabaseConfigured,
  readLocalStore,
  writeLocalStore,
  BriefTemplateRecord,
  ContentItemRecord,
} from "@/lib/prisma";
import { generateVideosFromBrief } from "@/lib/ai-video";
import { logEmployeeActivity } from "@/lib/activity-logger";
import { logSystemEvent } from "@/lib/logger";

const CreateBriefSchema = z.object({
  title: z.string().min(3, "Judul brief minimal 3 karakter"),
  promptTemplate: z.string().min(10, "Prompt template minimal 10 karakter"),
  referenceImages: z.array(z.string()).default([]),
  videosPerRun: z.number().int().min(1).max(3).default(1),
  intervalHours: z.number().int().min(1).max(24).default(6),
  isActive: z.boolean().default(true),
});

const UpdateBriefSchema = z.object({
  id: z.string(),
  title: z.string().min(3).optional(),
  promptTemplate: z.string().min(10).optional(),
  referenceImages: z.array(z.string()).optional(),
  videosPerRun: z.number().int().min(1).max(3).optional(),
  intervalHours: z.number().int().min(1).max(24).optional(),
  isActive: z.boolean().optional(),
  action: z.enum(["GENERATE_NOW"]).optional(),
});

export async function GET() {
  try {
    const store = readLocalStore();
    const localBriefs = store.briefTemplates.map((b) => ({
      ...b,
      _count: {
        contentItems: store.contentItems.filter(
          (c) => c.briefTemplateId === b.id
        ).length,
      },
    }));

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      const { data: rows, error } = await supabase
        .from("brief_templates")
        .select("*, content_items(count)")
        .order("created_at", { ascending: false });

      if (!error && rows) {
        const dbBriefs = rows.map((row: Record<string, unknown>) => {
          const countArr = row.content_items as
            | Array<{ count: number }>
            | undefined;
          const countVal = countArr?.[0]?.count ?? 0;
          return {
            ...mapBriefFromDb(row),
            _count: { contentItems: Number(countVal) },
          };
        });

        // Gabungkan brief dari Supabase dan Local Store (tanpa duplikat ID)
        // supaya brief yang tersimpan saat RLS belum di-policy tetap muncul
        const seenIds = new Set(dbBriefs.map((b) => b.id));
        const merged = [
          ...dbBriefs,
          ...localBriefs.filter((b) => !seenIds.has(b.id)),
        ];

        return NextResponse.json({ briefs: merged, provider: "supabase" });
      }
    }

    return NextResponse.json({ briefs: localBriefs, provider: "local" });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal memuat daftar brief",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = CreateBriefSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const now = new Date();
    const nextRun = new Date(
      now.getTime() + data.intervalHours * 60 * 60 * 1000
    );

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      const userId = await resolveSupabaseUserId(supabase);
      const { data: row, error } = await supabase
        .from("brief_templates")
        .insert({
          user_id: userId,
          title: data.title,
          prompt_template: data.promptTemplate,
          reference_images: data.referenceImages,
          videos_per_run: data.videosPerRun,
          interval_hours: data.intervalHours,
          is_active: data.isActive,
          next_run_at: data.isActive ? nextRun.toISOString() : null,
        })
        .select("*")
        .single();

      if (!error && row) {
        const mapped = mapBriefFromDb(row);
        // Sinkronkan juga ke Local Store agar data selalu konsisten
        const store = readLocalStore();
        store.briefTemplates = [
          mapped,
          ...store.briefTemplates.filter((b) => b.id !== mapped.id),
        ];
        writeLocalStore(store);

        return NextResponse.json(
          { brief: mapped, provider: "supabase" },
          { status: 201 }
        );
      }
    }

    if (isDatabaseConfigured()) {
      const user = await prisma.user.upsert({
        where: { email: "creator@aiplatform.local" },
        update: {},
        create: {
          email: "creator@aiplatform.local",
          name: "AI Content Creator",
        },
      });

      const created = await prisma.briefTemplate.create({
        data: {
          userId: user.id,
          title: data.title,
          promptTemplate: data.promptTemplate,
          referenceImages: data.referenceImages,
          videosPerRun: data.videosPerRun,
          intervalHours: data.intervalHours,
          isActive: data.isActive,
          nextRunAt: data.isActive ? nextRun : null,
        },
      });

      return NextResponse.json({ brief: created }, { status: 201 });
    }

    const store = readLocalStore();
    const newBrief: BriefTemplateRecord = {
      id: `brief_${Date.now()}`,
      userId: "user_default",
      title: data.title,
      promptTemplate: data.promptTemplate,
      referenceImages: data.referenceImages,
      videosPerRun: data.videosPerRun,
      intervalHours: data.intervalHours,
      isActive: data.isActive,
      lastRunAt: null,
      nextRunAt: data.isActive ? nextRun.toISOString() : null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    store.briefTemplates.unshift(newBrief);
    writeLocalStore(store);

    logEmployeeActivity({
      employeeId: "emp_bela",
      actionType: "BRIEF_CREATED",
      title: `Brief Baru: "${newBrief.title}"`,
      description: `Bela menyusun & menyimpan template prompt 9:16 (${newBrief.videosPerRun} video / ${newBrief.intervalHours} jam) beserta ${newBrief.referenceImages.length} foto referensi.`,
      status: "COMPLETED",
      relatedEntityId: "/briefs",
      updateCurrentTask: `Mengelola prompt "${newBrief.title}"`,
    });

    return NextResponse.json({ brief: newBrief }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal menyimpan brief baru",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = UpdateBriefSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data update tidak valid" },
        { status: 400 }
      );
    }

    const { id, action, ...updates } = parsed.data;
    const now = new Date();

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      const { data: existingRow } = await supabase
        .from("brief_templates")
        .select("*")
        .eq("id", id)
        .single();

      if (existingRow) {
        const existing = mapBriefFromDb(existingRow);

        if (action === "GENERATE_NOW") {
          if (existing.referenceImages.length === 0) {
            return NextResponse.json(
              { error: "Brief ini belum memiliki foto referensi. Unggah foto produk/model sebelum generate video." },
              { status: 400 }
            );
          }

          const generated = await generateVideosFromBrief({
            briefTitle: existing.title,
            promptTemplate: existing.promptTemplate,
            referenceImages: existing.referenceImages,
            videosPerRun: existing.videosPerRun,
          });

          const inserts = generated.map((vid) => ({
            user_id: existing.userId,
            brief_template_id: existing.id,
            title: vid.title,
            caption: vid.caption,
            video_url: vid.videoUrl,
            thumbnail_url: vid.thumbnailUrl,
            source: "AI_GENERATED",
            status: "READY",
          }));

          const { data: insertedRows, error: insertErr } = await supabase
            .from("content_items")
            .insert(inserts)
            .select("*");

          const nextRunAt = new Date(
            now.getTime() + existing.intervalHours * 60 * 60 * 1000
          ).toISOString();

          const { data: updatedRow } = await supabase
            .from("brief_templates")
            .update({
              last_run_at: now.toISOString(),
              next_run_at: existing.isActive ? nextRunAt : null,
            })
            .eq("id", id)
            .select("*")
            .single();

          if (!insertErr && insertedRows && insertedRows.length > 0) {
            return NextResponse.json({
              brief: updatedRow ? mapBriefFromDb(updatedRow) : existing,
              generatedCount: insertedRows.length,
              needsClientMotionRender: generated.some(
                (g) => g.needsClientMotionRender
              ),
              items: insertedRows.map((row, idx) => ({
                ...mapContentFromDb(row),
                referenceImages:
                  generated[idx]?.referenceImages || existing.referenceImages,
              })),
              provider: "supabase",
            });
          }
        }

        const nextActive = updates.isActive ?? existing.isActive;
        const nextInterval = updates.intervalHours ?? existing.intervalHours;
        const computedNextRun = nextActive
          ? existing.nextRunAt ||
            new Date(
              now.getTime() + nextInterval * 60 * 60 * 1000
            ).toISOString()
          : null;

        const dbUpdates: Record<string, unknown> = {
          next_run_at: computedNextRun,
        };
        if (updates.title !== undefined) dbUpdates.title = updates.title;
        if (updates.promptTemplate !== undefined)
          dbUpdates.prompt_template = updates.promptTemplate;
        if (updates.referenceImages !== undefined)
          dbUpdates.reference_images = updates.referenceImages;
        if (updates.videosPerRun !== undefined)
          dbUpdates.videos_per_run = updates.videosPerRun;
        if (updates.intervalHours !== undefined)
          dbUpdates.interval_hours = updates.intervalHours;
        if (updates.isActive !== undefined)
          dbUpdates.is_active = updates.isActive;

        const { data: updatedRow, error: updErr } = await supabase
          .from("brief_templates")
          .update(dbUpdates)
          .eq("id", id)
          .select("*")
          .single();

        if (!updErr && updatedRow) {
          return NextResponse.json({
            brief: mapBriefFromDb(updatedRow),
            provider: "supabase",
          });
        }
      }
    }

    const store = readLocalStore();
    const index = store.briefTemplates.findIndex((b) => b.id === id);
    if (index === -1) {
      return NextResponse.json(
        { error: "Brief tidak ditemukan" },
        { status: 404 }
      );
    }

    const current = store.briefTemplates[index];

    if (action === "GENERATE_NOW") {
      if (current.referenceImages.length === 0) {
        return NextResponse.json(
          { error: "Brief ini belum memiliki foto referensi. Unggah foto produk/model sebelum generate video." },
          { status: 400 }
        );
      }

      const generated = await generateVideosFromBrief({
        briefTitle: current.title,
        promptTemplate: current.promptTemplate,
        referenceImages: current.referenceImages,
        videosPerRun: current.videosPerRun,
      });

      const createdItems: ContentItemRecord[] = generated.map((vid, idx) => ({
        id: `content_${Date.now()}_${idx}`,
        userId: current.userId,
        briefTemplateId: current.id,
        title: vid.title,
        caption: vid.caption,
        videoUrl: vid.videoUrl,
        thumbnailUrl: vid.thumbnailUrl,
        referenceImages:
          vid.referenceImages && vid.referenceImages.length > 0
            ? vid.referenceImages
            : current.referenceImages,
        source: "AI_GENERATED",
        status: "READY",
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      }));

      store.contentItems.unshift(...createdItems);
      const nextRun = new Date(
        now.getTime() + current.intervalHours * 60 * 60 * 1000
      ).toISOString();

      store.briefTemplates[index] = {
        ...current,
        lastRunAt: now.toISOString(),
        nextRunAt: current.isActive ? nextRun : null,
        updatedAt: now.toISOString(),
      };

      writeLocalStore(store);

      logEmployeeActivity({
        employeeId: "emp_bela",
        actionType: "CONTENT_GENERATED",
        title: `Generate ${createdItems.length} Video 9:16 dari "${current.title}"`,
        description: `Bela & Apta memproses ${createdItems.length} variasi video vertikal 9:16 beserta hook & caption siap upload.`,
        status: "COMPLETED",
        relatedEntityId: "/storage",
        updateCurrentTask: `Selesai generate "${current.title}"`,
      });
      logSystemEvent({
        level: "INFO",
        source: "API",
        message: `Generate Now berhasil membuat ${createdItems.length} video 9:16 untuk brief "${current.title}".`,
      });
      return NextResponse.json({
        brief: store.briefTemplates[index],
        generatedCount: createdItems.length,
        needsClientMotionRender: generated.some(
          (g) => g.needsClientMotionRender
        ),
        items: createdItems,
      });
    }

    const nextActive = updates.isActive ?? current.isActive;
    const nextInterval = updates.intervalHours ?? current.intervalHours;
    const computedNextRun = nextActive
      ? current.nextRunAt ||
        new Date(now.getTime() + nextInterval * 60 * 60 * 1000).toISOString()
      : null;

    store.briefTemplates[index] = {
      ...current,
      ...updates,
      nextRunAt: computedNextRun,
      updatedAt: now.toISOString(),
    };

    writeLocalStore(store);
    return NextResponse.json({ brief: store.briefTemplates[index] });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal memperbarui brief",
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
        { error: "Parameter ID brief diperlukan" },
        { status: 400 }
      );
    }

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      await supabase.from("brief_templates").delete().eq("id", id);
    }

    const store = readLocalStore();
    store.briefTemplates = store.briefTemplates.filter((b) => b.id !== id);
    writeLocalStore(store);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal menghapus brief",
      },
      { status: 500 }
    );
  }
}
