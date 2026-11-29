import fs from "fs";
import path from "path";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  DEFAULT_DRIVE_FOLDER_ID,
  DEFAULT_DRIVE_FOLDER_URL,
  getGoogleDriveConfig,
  uploadFileToGoogleDrive,
} from "@/lib/google-drive";
import { formatDriveStreamUrl } from "@/lib/google-drive-url";

export { DEFAULT_DRIVE_FOLDER_ID, DEFAULT_DRIVE_FOLDER_URL };
export const REFERENCE_BUCKET = "reference-images";
export const VIDEO_BUCKET = "content-videos";

export interface UploadResult {
  url: string;
  path: string;
  bucket: string;
  isMock?: boolean;
  driveFileId?: string;
  driveFolderId?: string;
  driveViewUrl?: string;
}

async function ensureBucketExists(bucketName: string) {
  const supabase = await getSupabaseAdminClient();
  if (!supabase) return null;

  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = buckets?.some((b) => b.name === bucketName);
    if (!exists) {
      await supabase.storage.createBucket(bucketName, {
        public: true,
      });
    }
  } catch {
    // Abaikan jika anon/publishable key tidak punya izin createBucket
  }

  return supabase;
}

/**
 * Mengunggah foto referensi produk/model/lokasi ke Supabase Storage (bucket: reference-images),
 * dengan fallback penyimpanan lokal ke public/uploads/references agar gambar tetap tampil nyata.
 */
export async function uploadReferenceImage(
  file: File | Blob,
  fileName: string
): Promise<UploadResult> {
  const supabase = await ensureBucketExists(REFERENCE_BUCKET);
  const safeName = `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const filePath = `references/${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (supabase) {
    try {
      const { error } = await supabase.storage
        .from(REFERENCE_BUCKET)
        .upload(filePath, buffer, {
          contentType: file.type || "image/jpeg",
          upsert: true,
        });

      if (!error) {
        const { data } = supabase.storage
          .from(REFERENCE_BUCKET)
          .getPublicUrl(filePath);
        return {
          url: data.publicUrl,
          path: filePath,
          bucket: REFERENCE_BUCKET,
        };
      }
    } catch {
      // Fallback ke file lokal
    }
  }

  // Simpan ke public/uploads/references agar URL gambar cepat & tidak membebani JSON dengan base64 raksasa
  try {
    const dir = path.join(process.cwd(), "public", "uploads", "references");
    fs.mkdirSync(dir, { recursive: true });
    const fullPath = path.join(dir, safeName);
    fs.writeFileSync(fullPath, buffer);
    return {
      url: `/uploads/references/${safeName}`,
      path: filePath,
      bucket: "local-public",
    };
  } catch {
    const mime = file.type || "image/jpeg";
    return {
      url: `data:${mime};base64,${buffer.toString("base64")}`,
      path: filePath,
      bucket: REFERENCE_BUCKET,
    };
  }
}

/**
 * Mengunggah file video 9:16 (hasil AI Veo/Kling/Wan, Built-in Motion Synthesizer, maupun manual upload)
 * ke Supabase Storage (bucket: content-videos) atau public/uploads/videos.
 */
export async function uploadVideoToStorage(
  file: File | Blob | Buffer,
  fileName: string,
  contentType = "video/mp4"
): Promise<UploadResult> {
  const safeName = `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const filePath = `videos/${safeName}`;

  const body =
    file instanceof Buffer
      ? file
      : Buffer.from(await (file as Blob).arrayBuffer());

  // 1. Prioritas Utama: Jika Google Drive dikonfigurasi, simpan langsung ke Google Drive Folder
  const driveConfig = getGoogleDriveConfig();
  if (driveConfig.isConfigured) {
    try {
      const driveResult = await uploadFileToGoogleDrive({
        buffer: body,
        fileName: safeName,
        mimeType: contentType,
        folderId: driveConfig.folderId,
      });

      return {
        url: formatDriveStreamUrl(driveResult.fileId),
        path: `drive/${driveResult.fileId}`,
        bucket: "google-drive",
        driveFileId: driveResult.fileId,
        driveFolderId: driveResult.folderId,
        driveViewUrl: driveResult.viewUrl,
      };
    } catch (driveErr) {
      console.error(
        "[Storage] Upload ke Google Drive folder gagal, mencoba fallback ke storage sekunder:",
        driveErr
      );
    }
  }

  // 2. Fallback: Supabase Storage (bucket: content-videos)
  const supabase = await ensureBucketExists(VIDEO_BUCKET);
  if (supabase) {
    try {
      const { error } = await supabase.storage
        .from(VIDEO_BUCKET)
        .upload(filePath, body, {
          contentType,
          upsert: true,
        });

      if (!error) {
        const { data } = supabase.storage
          .from(VIDEO_BUCKET)
          .getPublicUrl(filePath);
        return {
          url: data.publicUrl,
          path: filePath,
          bucket: VIDEO_BUCKET,
        };
      }
    } catch {
      // Fallback ke penyimpanan public/uploads/videos
    }
  }

  try {
    const dir = path.join(process.cwd(), "public", "uploads", "videos");
    fs.mkdirSync(dir, { recursive: true });
    const fullPath = path.join(dir, safeName);
    fs.writeFileSync(fullPath, body);
    return {
      url: `/uploads/videos/${safeName}`,
      path: filePath,
      bucket: "local-public",
    };
  } catch {
    const mime = contentType || "video/webm";
    return {
      url: `data:${mime};base64,${body.toString("base64")}`,
      path: filePath,
      bucket: VIDEO_BUCKET,
    };
  }
}
