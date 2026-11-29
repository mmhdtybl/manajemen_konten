import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  resolveSupabaseUserId,
  mapContentFromDb,
} from "@/lib/supabase/admin";
import {
  prisma,
  isDatabaseConfigured,
  readLocalStore,
  writeLocalStore,
  ContentItemRecord,
} from "@/lib/prisma";
import { uploadReferenceImage, uploadVideoToStorage } from "@/lib/storage";
import { generateVideoCaptionWithGemini, VideoCaptionError } from "@/lib/ai-video";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    // 1. Jika dikirim sebagai multipart/form-data (upload file ke Supabase Storage)
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const uploadType = (formData.get("type") as string) || "video";

      if (uploadType === "reference") {
        const files = formData.getAll("files") as File[];
        if (!files.length) {
          return NextResponse.json(
            { error: "Tidak ada file foto referensi yang dipilih" },
            { status: 400 }
          );
        }

        const results = await Promise.all(
          files.map((file) => uploadReferenceImage(file, file.name))
        );
        return NextResponse.json({
          urls: results.map((r) => r.url),
          results,
        });
      }

      if (uploadType === "generated_video") {
        const file = formData.get("file") as File | null;
        const contentItemId = (formData.get("contentItemId") as string) || "";
        if (!file) {
          return NextResponse.json(
            { error: "File hasil render video tidak ditemukan" },
            { status: 400 }
          );
        }

        const uploaded = await uploadVideoToStorage(
          file,
          file.name || `ai-motion-${Date.now()}.webm`,
          file.type || "video/webm"
        );

        if (contentItemId) {
          const supabase = await getSupabaseAdminClient();
          if (supabase) {
            await supabase
              .from("content_items")
              .update({ video_url: uploaded.url, status: "READY" })
              .eq("id", contentItemId);
          }

          const store = readLocalStore();
          const idx = store.contentItems.findIndex(
            (c) => c.id === contentItemId
          );
          if (idx !== -1) {
            store.contentItems[idx].videoUrl = uploaded.url;
            store.contentItems[idx].status = "READY";
            store.contentItems[idx].updatedAt = new Date().toISOString();
            writeLocalStore(store);
          }
        }

        return NextResponse.json({
          url: uploaded.url,
          contentItemId,
          bucket: uploaded.bucket,
          driveFileId: uploaded.driveFileId || null,
          driveViewUrl: uploaded.driveViewUrl || null,
        });
      }

      // Upload video manual ke Supabase Storage (content-videos)
      const file = formData.get("file") as File | null;
      const title =
        (formData.get("title") as string)?.trim() ||
        file?.name.replace(/\.[^/.]+$/, "") ||
        "Manual Video Upload";
      let caption = (formData.get("caption") as string)?.trim() || "";
      const customVideoUrl = (formData.get("videoUrl") as string)?.trim();

      // Jika caption kosong, AI membaca isi video sebelum item disimpan.
      if (!caption && file && file.size > 0) {
        try {
          const generated = await generateVideoCaptionWithGemini(file, title);
          caption = generated.caption;
        } catch (error) {
          const message = error instanceof VideoCaptionError
            ? error.message
            : "AI gagal membaca isi video.";
          return NextResponse.json({ error: message }, { status: 422 });
        }
      }
      const thumbnailUrl =
        (formData.get("thumbnailUrl") as string)?.trim() ||
        "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&auto=format&fit=crop&q=80";

      let finalVideoUrl = customVideoUrl;
      let uploaded: Awaited<ReturnType<typeof uploadVideoToStorage>> | null = null;
      if (file && file.size > 0) {
        uploaded = await uploadVideoToStorage(
          file,
          file.name,
          file.type || "video/mp4"
        );
        finalVideoUrl = uploaded.url;
      }

      if (!finalVideoUrl) {
        finalVideoUrl =
          "https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-dancing-40037-large.mp4";
      }

      const supabase = await getSupabaseAdminClient();
      if (supabase) {
        const userId = await resolveSupabaseUserId(supabase);
        const { data: insertedRow, error } = await supabase
          .from("content_items")
          .insert({
            user_id: userId,
            brief_template_id: null,
            title,
            caption,
            video_url: finalVideoUrl,
            thumbnail_url: thumbnailUrl,
            source: "MANUAL_UPLOAD",
            status: "READY",
          })
          .select("*")
          .single();

        if (!error && insertedRow) {
          return NextResponse.json(
            {
              item: mapContentFromDb(insertedRow),
              provider: "supabase",
              storage: uploaded?.bucket || "url",
              driveFileId: uploaded?.driveFileId || null,
            },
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

        const item = await prisma.contentItem.create({
          data: {
            userId: user.id,
            briefTemplateId: null,
            title,
            caption,
            videoUrl: finalVideoUrl,
            thumbnailUrl,
            source: "MANUAL_UPLOAD",
            status: "READY",
          },
        });

        return NextResponse.json(
          {
            item,
            storage: uploaded?.bucket || "url",
            driveFileId: uploaded?.driveFileId || null,
          },
          { status: 201 }
        );
      }

      const now = new Date().toISOString();
      const store = readLocalStore();
      const newItem: ContentItemRecord = {
        id: `content_${Date.now()}`,
        userId: "user_default",
        briefTemplateId: null,
        title,
        caption,
        videoUrl: finalVideoUrl,
        thumbnailUrl,
        source: "MANUAL_UPLOAD",
        status: "READY",
        createdAt: now,
        updatedAt: now,
      };

      store.contentItems.unshift(newItem);
      writeLocalStore(store);

      return NextResponse.json(
        {
          item: newItem,
          storage: uploaded?.bucket || "url",
          driveFileId: uploaded?.driveFileId || null,
        },
        { status: 201 }
      );
    }

    // 2. Jika dikirim sebagai JSON payload
    const body = await req.json();
    const title = (body.title as string)?.trim() || "Manual Video Upload";
    const caption = (body.caption as string)?.trim() || "";
    const videoUrl =
      (body.videoUrl as string)?.trim() ||
      "https://assets.mixkit.co/videos/preview/mixkit-woman-applying-face-cream-in-the-mirror-41610-large.mp4";
    const thumbnailUrl =
      (body.thumbnailUrl as string)?.trim() ||
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=600&auto=format&fit=crop&q=80";

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      const userId = await resolveSupabaseUserId(supabase);
      const { data: insertedRow, error } = await supabase
        .from("content_items")
        .insert({
          user_id: userId,
          brief_template_id: null,
          title,
          caption,
          video_url: videoUrl,
          thumbnail_url: thumbnailUrl,
          source: "MANUAL_UPLOAD",
          status: "READY",
        })
        .select("*")
        .single();

      if (!error && insertedRow) {
        return NextResponse.json(
          { item: mapContentFromDb(insertedRow), provider: "supabase" },
          { status: 201 }
        );
      }
    }

    const now = new Date().toISOString();
    const store = readLocalStore();
    const newItem: ContentItemRecord = {
      id: `content_${Date.now()}`,
      userId: "user_default",
      briefTemplateId: null,
      title,
      caption,
      videoUrl,
      thumbnailUrl,
      source: "MANUAL_UPLOAD",
      status: "READY",
      createdAt: now,
      updatedAt: now,
    };

    store.contentItems.unshift(newItem);
    writeLocalStore(store);
    return NextResponse.json({ item: newItem }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal mengunggah file",
      },
      { status: 500 }
    );
  }
}
