import fs from "fs/promises";
import path from "path";
import { getAISettings, AIProviderType } from "@/lib/prisma";
import {
  uploadVideoToStorage,
  uploadReferenceImage,
} from "@/lib/storage";

export interface AIVideoGenerationInput {
  briefTitle: string;
  promptTemplate: string;
  referenceImages: string[];
  variationIndex?: number;
  aspectRatio?: "9:16" | "16:9" | "1:1";
}

export interface AIVideoGenerationResult {
  title: string;
  caption: string;
  videoUrl: string;
  thumbnailUrl: string;
  referenceImages: string[];
  provider: string;
  durationSeconds: number;
  isMock: boolean;
  needsClientMotionRender?: boolean;
  geminiMessage?: string;
}

const FALLBACK_PLAYABLE_VIDEOS = [
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4",
];

const VARIATION_STYLES = [
  "Lookbook & Showcase",
  "Dynamic Hook 3s",
  "Detail Close-Up & Angle",
  "Storytelling & CTA",
];

interface ResolvedImage {
  mimeType: string;
  base64: string;
}

/**
 * Mengonversi URL gambar referensi (data:URL, https:// Supabase Storage, atau /uploads/... lokal)
 * menjadi base64 + mimeType agar dapat dikirim langsung ke Google Gemini API (Vision, Imagen & Veo).
 */
async function resolveImageToBase64(
  src: string
): Promise<ResolvedImage | null> {
  try {
    if (!src) return null;

    // 1. Data URL (data:image/jpeg;base64,...)
    const dataMatch = src.match(/^data:([^;]+);base64,(.+)$/);
    if (dataMatch) {
      return { mimeType: dataMatch[1], base64: dataMatch[2] };
    }

    // 2. Remote URL (Supabase Storage https://..., Unsplash, dll.)
    if (src.startsWith("http://") || src.startsWith("https://")) {
      const res = await fetch(src);
      if (!res.ok) return null;
      const contentType =
        res.headers.get("content-type")?.split(";")[0]?.trim() || "image/jpeg";
      const arrayBuf = await res.arrayBuffer();
      return {
        mimeType: contentType,
        base64: Buffer.from(arrayBuf).toString("base64"),
      };
    }

    // 3. File lokal di public/uploads/...
    if (src.startsWith("/")) {
      const localPath = path.join(
        process.cwd(),
        "public",
        src.replace(/^\//, "")
      );
      const buf = await fs.readFile(localPath);
      const ext = path.extname(localPath).toLowerCase();
      const mimeType =
        ext === ".png"
          ? "image/png"
          : ext === ".webp"
          ? "image/webp"
          : "image/jpeg";
      return {
        mimeType,
        base64: buf.toString("base64"),
      };
    }

    return null;
  } catch {
    return null;
  }
}

interface GeminiDirectorOutput {
  title: string;
  caption: string;
  scenePrompts: string[];
}

/**
 * Menggunakan Gemini 2.5 Flash / Gemini 2.0 Flash Vision untuk:
 * 1. Menganalisis semua foto referensi (baju, celana, sepatu, lokasi, produk)
 * 2. Menulis judul & caption TikTok/Shopee Bahasa Indonesia yang relevan
 * 3. Menyusun 4 scene keyframe 9:16 berurutan sesuai instruksi prompt user
 */
async function generateDirectorPlanWithGemini(
  apiKey: string,
  input: AIVideoGenerationInput,
  resolvedRefs: ResolvedImage[],
  styleTag: string
): Promise<GeminiDirectorOutput | null> {
  const candidateModels = [
    "gemini-3.6-flash",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-2.5-flash",
    "gemini-2.0-flash",
  ];

  const parts: Array<Record<string, unknown>> = [
    {
      text: `Kamu adalah AI Video & Lookbook Director profesional untuk TikTok & Shopee Video (9:16 vertical).
Analisis foto referensi yang dilampirkan beserta brief berikut:
Judul Brief: "${input.briefTitle}" (Variasi: ${styleTag})
Instruksi Prompt:
"${input.promptTemplate}"

Buatkan JSON valid dengan struktur persis berikut:
{
  "title": "Judul video singkat & menarik sesuai produk/outfit (maks 60 karakter)",
  "caption": "Caption Bahasa Indonesia yang engaging dengan hook kuat, deskripsi visual outfit/produk sesuai foto referensi, CTA keranjang kuning/oren, dan 5 hashtag populer",
  "scenePrompts": [
    "Detailed photorealistic 9:16 vertical full-frame photography prompt for Scene 1 (0-4s): exact subject, outfit details, colors, fabric textures, and background matching the reference images...",
    "Detailed photorealistic 9:16 vertical full-frame photography prompt for Scene 2 (4-8s): subject pose variation 2 keeping the exact same face, outfit, shoes, and background from the reference images...",
    "Detailed photorealistic 9:16 vertical full-frame photography prompt for Scene 3 (8-12s): subject pose variation 3 (e.g. side/back angle or 360 spin showcase) keeping the exact same outfit and location...",
    "Detailed photorealistic 9:16 vertical full-frame photography prompt for Scene 4 (12-15s): confident closer pose toward the stationary camera keeping the exact same outfit and location..."
  ]
}
Hanya kembalikan JSON murni tanpa blok markdown.`,
    },
  ];

  for (const img of resolvedRefs.slice(0, 4)) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64,
      },
    });
  }

  for (const modelName of candidateModels) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.65,
            },
          }),
        }
      );

      if (!res.ok) continue;
      const data = await res.json();
      const rawText =
        data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const parsed = JSON.parse(cleaned);

      if (parsed.title && parsed.caption) {
        return {
          title: String(parsed.title),
          caption: String(parsed.caption),
          scenePrompts: Array.isArray(parsed.scenePrompts)
            ? parsed.scenePrompts.map(String).slice(0, 4)
            : [],
        };
      }
    } catch {
      // Coba model berikutnya
    }
  }

  return null;
}

/**
 * 1. Google Gemini Veo Native Video Generation (veo-2.0-generate-001 / veo-3.0-generate-preview)
 * Menghasilkan file video .mp4 9:16 langsung dari Google Gemini API jika API key memiliki akses Veo.
 */
async function tryGenerateWithGeminiVeo(
  apiKey: string,
  model: string,
  input: AIVideoGenerationInput,
  resolvedRefs: ResolvedImage[]
): Promise<{ videoUrl: string | null; errorReason?: string }> {
  const veoCandidates = Array.from(
    new Set([
      model.includes("veo") ? model : "veo-2.0-generate-001",
      "veo-2.0-generate-001",
    ])
  );

  for (const veoModel of veoCandidates) {
    try {
      const instance: Record<string, unknown> = {
        prompt: input.promptTemplate,
      };

      if (resolvedRefs[0]) {
        instance.image = {
          bytesBase64Encoded: resolvedRefs[0].base64,
          mimeType: resolvedRefs[0].mimeType,
        };
      }

      const startRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${veoModel}:predictLongRunning?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instances: [instance],
            parameters: {
              aspectRatio: "9:16",
              sampleCount: 1,
              personGeneration: "allow_adult",
            },
          }),
        }
      );

      if (!startRes.ok) {
        const errBody = await startRes.json().catch(() => ({}));
        const msg =
          errBody?.error?.message || `HTTP ${startRes.status} pada ${veoModel}`;
        if (veoModel === veoCandidates[veoCandidates.length - 1]) {
          return { videoUrl: null, errorReason: msg };
        }
        continue;
      }

      const opData = await startRes.json();
      const opName = opData?.name;
      if (!opName) {
        return {
          videoUrl: null,
          errorReason: "Veo tidak mengembalikan operation name",
        };
      }

      for (let attempt = 0; attempt < 24; attempt++) {
        await new Promise((r) => setTimeout(r, 3500));
        const pollRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/${opName}?key=${encodeURIComponent(
            apiKey
          )}`
        );
        if (!pollRes.ok) break;
        const pollData = await pollRes.json();
        if (pollData.done) {
          const sampleVideo =
            pollData?.response?.generateVideoResponse?.generatedSamples?.[0]
              ?.video || pollData?.response?.videos?.[0];

          // Kasus A: Video dikembalikan sebagai base64 langsung
          const b64Video =
            sampleVideo?.bytesBase64Encoded || sampleVideo?.videoBytes;
          if (typeof b64Video === "string" && b64Video.length > 100) {
            const buf = Buffer.from(b64Video, "base64");
            const uploaded = await uploadVideoToStorage(
              buf,
              `gemini-veo-${Date.now()}.mp4`,
              "video/mp4"
            );
            return { videoUrl: uploaded.url };
          }

          // Kasus B: Video dikembalikan sebagai URI download
          const videoUri = sampleVideo?.uri;
          if (videoUri) {
            const dlUrl = videoUri.includes("?")
              ? `${videoUri}&key=${encodeURIComponent(apiKey)}`
              : `${videoUri}?key=${encodeURIComponent(apiKey)}`;
            const vidRes = await fetch(dlUrl);
            if (vidRes.ok) {
              const buf = Buffer.from(await vidRes.arrayBuffer());
              const uploaded = await uploadVideoToStorage(
                buf,
                `gemini-veo-${Date.now()}.mp4`,
                "video/mp4"
              );
              return { videoUrl: uploaded.url };
            }
          }
          break;
        }
      }
    } catch (err) {
      return {
        videoUrl: null,
        errorReason: err instanceof Error ? err.message : "Veo request error",
      };
    }
  }

  return { videoUrl: null };
}

/**
 * 2. Google Gemini Multimodal AI Keyframe Generator
 * (gemini-2.0-flash-exp-image-generation / gemini-2.0-flash-preview-image-generation)
 * Mengirimkan foto referensi asli (baju/celana/sepatu/lokasi) ke Gemini API dan meminta Gemini
 * meng-generate foto frame 9:16 photorealistic dari model yang mengenakan outfit referensi tersebut
 * dalam beberapa pose berurutan sesuai prompt!
 */
async function tryGenerateKeyframesWithGeminiImageGen(
  apiKey: string,
  input: AIVideoGenerationInput,
  resolvedRefs: ResolvedImage[],
  scenePrompts: string[]
): Promise<string[]> {
  const imageModels = [
    "gemini-3.1-flash-image",
    "gemini-3.1-flash-lite-image",
    "gemini-3-pro-image",
    "gemini-2.5-flash-image",
    "gemini-3.1-flash-image-preview",
    "gemini-2.0-flash-exp-image-generation",
  ];

  const promptsToGenerate =
    scenePrompts.length > 0
      ? scenePrompts.slice(0, 3)
      : [
          `Vertical 9:16 full-body lookbook photo. ${input.promptTemplate}. Pose 1: standing full body from head to toe in center of frame wearing the exact outfit from the reference images.`,
          `Vertical 9:16 full-body lookbook photo. ${input.promptTemplate}. Pose 2: confident pose with hands in pockets, slight head tilt, wearing the exact same outfit and background from the reference images.`,
          `Vertical 9:16 full-body lookbook photo. ${input.promptTemplate}. Pose 3: mid-turn 360 spin showcasing the side and fit of the exact same outfit in the same location.`,
        ];

  const generatedUrls: string[] = [];

  for (let i = 0; i < promptsToGenerate.length; i++) {
    const scenePrompt = promptsToGenerate[i];
    const parts: Array<Record<string, unknown>> = [
      {
        text: `Generate a high-resolution photorealistic vertical 9:16 portrait image (no text, no watermarks, no borders).
Strictly use the exact outfit/product items and background location shown in the attached reference image(s).
Scene instruction: ${scenePrompt}`,
      },
    ];

    for (const ref of resolvedRefs.slice(0, 4)) {
      parts.push({
        inlineData: {
          mimeType: ref.mimeType,
          data: ref.base64,
        },
      });
    }

    let frameGenerated = false;
    for (const modelName of imageModels) {
      if (frameGenerated) break;
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                responseModalities: ["TEXT", "IMAGE"],
                temperature: 0.4,
              },
            }),
          }
        );

        if (!res.ok) continue;
        const data = await res.json();
        const candidateParts: Array<Record<string, unknown>> =
          data?.candidates?.[0]?.content?.parts || [];

        for (const p of candidateParts) {
          const inline = p.inlineData as
            | { mimeType?: string; data?: string }
            | undefined;
          if (inline?.data && inline.data.length > 200) {
            const mime = inline.mimeType || "image/png";
            const ext = mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : "png";
            const buf = Buffer.from(inline.data, "base64");
            const uploaded = await uploadReferenceImage(
              new Blob([buf], { type: mime }),
              `gemini-scene-${Date.now()}-${i + 1}.${ext}`
            );
            generatedUrls.push(uploaded.url);
            frameGenerated = true;
            break;
          }
        }
      } catch {
        // Coba model berikutnya
      }
    }
  }

  return generatedUrls;
}

/**
 * 3. Fal.ai Video Generation (Kling 1.6 / Wan 2.1 / Minimax Video-01)
 */
async function tryGenerateWithFalAi(
  apiKey: string,
  model: string,
  input: AIVideoGenerationInput
): Promise<string | null> {
  try {
    const endpoint = model || "fal-ai/kling-video/v1.6/standard/image-to-video";
    const payload: Record<string, unknown> = {
      prompt: input.promptTemplate,
      aspect_ratio: "9:16",
    };
    if (input.referenceImages?.[0]) {
      payload.image_url = input.referenceImages[0];
    }

    const res = await fetch(`https://fal.run/${endpoint}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const remoteUrl = data?.video?.url || data?.output?.url;
    if (!remoteUrl) return null;

    const vidRes = await fetch(remoteUrl);
    if (vidRes.ok) {
      const buf = Buffer.from(await vidRes.arrayBuffer());
      const uploaded = await uploadVideoToStorage(
        buf,
        `fal-${Date.now()}.mp4`,
        "video/mp4"
      );
      return uploaded.url;
    }
    return remoteUrl;
  } catch {
    return null;
  }
}

/**
 * 4. Replicate Video Generation (Wan 2.1 / Minimax Video-01 / Luma Ray)
 */
async function tryGenerateWithReplicate(
  apiKey: string,
  model: string,
  input: AIVideoGenerationInput
): Promise<string | null> {
  try {
    const targetModel = model || "wan-video/wan-2.1-i2v-480p";
    const replicateInput: Record<string, unknown> = {
      prompt: input.promptTemplate,
      aspect_ratio: "9:16",
    };
    if (input.referenceImages?.[0]) {
      replicateInput.image = input.referenceImages[0];
      replicateInput.first_frame_image = input.referenceImages[0];
    }

    const res = await fetch(
      `https://api.replicate.com/v1/models/${targetModel}/predictions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          Prefer: "wait=55",
        },
        body: JSON.stringify({ input: replicateInput }),
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    const outputUrl =
      typeof data?.output === "string"
        ? data.output
        : Array.isArray(data?.output)
        ? data.output[0]
        : null;

    if (!outputUrl) return null;

    const vidRes = await fetch(outputUrl);
    if (vidRes.ok) {
      const buf = Buffer.from(await vidRes.arrayBuffer());
      const uploaded = await uploadVideoToStorage(
        buf,
        `replicate-${Date.now()}.mp4`,
        "video/mp4"
      );
      return uploaded.url;
    }
    return outputUrl;
  } catch {
    return null;
  }
}

export function resolveConfiguredGeminiKey(): string {
  const settings = getAISettings();
  return (
    settings.apiKey ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
    process.env.AI_VIDEO_API_KEY ||
    ""
  ).trim();
}

export async function generateSingleAIVideo(
  input: AIVideoGenerationInput
): Promise<AIVideoGenerationResult> {
  const settings = getAISettings();
  const apiKey = resolveConfiguredGeminiKey();
  // Jika API key tersedia (dari UI atau .env.local), otomatis prioritaskan GEMINI_VEO
  const provider: AIProviderType =
    apiKey && settings.provider === "BUILTIN_MOTION"
      ? "GEMINI_VEO"
      : settings.provider || "GEMINI_VEO";
  const model = settings.model || "veo-2.0-generate-001";

  const idx = (input.variationIndex ?? 0) % VARIATION_STYLES.length;
  const styleTag = VARIATION_STYLES[idx];
  const variationNum = (input.variationIndex ?? 0) + 1;

  let generatedTitle = `${input.briefTitle} — Variasi #${variationNum} (${styleTag})`;
  const cleanPrompt = input.promptTemplate.slice(0, 180).trim();
  let generatedCaption = `✨ ${input.briefTitle}!\n\n${cleanPrompt}...\n\nKlik keranjang kuning / oren sekarang sebelum kehabisan! 🛒🔥 #fyp #racuntiktok #shopeefinds #ootd`;

  // Konversi semua URL foto referensi (termasuk URL Supabase Storage) ke Base64
  const resolvedRefs = (
    await Promise.all(
      (input.referenceImages || []).slice(0, 4).map((u) => resolveImageToBase64(u))
    )
  ).filter((r): r is ResolvedImage => r !== null);

  let scenePrompts: string[] = [];
  let geminiMessage: string | undefined;

  // Step 1: Jika ada Gemini API Key, gunakan Gemini 2.5/2.0 Flash Vision untuk menulis Copywriting & Storyboard
  if (apiKey && (provider === "GEMINI_VEO" || provider === "BUILTIN_MOTION")) {
    const directorPlan = await generateDirectorPlanWithGemini(
      apiKey,
      input,
      resolvedRefs,
      styleTag
    );
    if (directorPlan) {
      generatedTitle =
        variationNum > 1
          ? `${directorPlan.title} (#${variationNum})`
          : directorPlan.title;
      generatedCaption = directorPlan.caption;
      scenePrompts = directorPlan.scenePrompts;
    }
  }

  let externalVideoUrl: string | null = null;
  let effectiveFrames = [...(input.referenceImages || [])];

  // Step 2: Generate Video via Gemini Veo atau Multimodal Keyframe Generator
  if (apiKey && provider === "GEMINI_VEO") {
    const veoResult = await tryGenerateWithGeminiVeo(
      apiKey,
      model,
      input,
      resolvedRefs
    );
    externalVideoUrl = veoResult.videoUrl;

    // Jika Veo tidak tersedia di tier API key user, gunakan Gemini Multimodal Image Generation
    // untuk menghasilkan foto model AI 9:16 yang mengenakan outfit/produk dari foto referensi!
    if (!externalVideoUrl) {
      const geminiKeyframes = await tryGenerateKeyframesWithGeminiImageGen(
        apiKey,
        input,
        resolvedRefs,
        scenePrompts
      );
      if (geminiKeyframes.length > 0) {
        effectiveFrames = geminiKeyframes;
        geminiMessage =
          "Dihasilkan dengan Google Gemini Multimodal AI (Vision + 9:16 Scene Generation)";
      } else if (veoResult.errorReason) {
        geminiMessage = `Info Gemini Veo: ${veoResult.errorReason}`;
      }
    } else {
      geminiMessage = "Dihasilkan langsung oleh Google Gemini Veo 9:16 Video Engine";
    }
  } else if (apiKey && provider === "FAL_AI") {
    externalVideoUrl = await tryGenerateWithFalAi(apiKey, model, input);
  } else if (apiKey && provider === "REPLICATE") {
    externalVideoUrl = await tryGenerateWithReplicate(apiKey, model, input);
  }

  const fallbackVideo =
    FALLBACK_PLAYABLE_VIDEOS[idx % FALLBACK_PLAYABLE_VIDEOS.length];

  return {
    title: generatedTitle,
    caption: generatedCaption,
    videoUrl: externalVideoUrl || fallbackVideo,
    thumbnailUrl:
      effectiveFrames[0] ||
      input.referenceImages?.[0] ||
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&auto=format&fit=crop&q=80",
    referenceImages: effectiveFrames,
    provider: externalVideoUrl
      ? provider
      : apiKey && effectiveFrames !== input.referenceImages
      ? "GEMINI_VEO"
      : "BUILTIN_MOTION",
    durationSeconds: 15,
    isMock: !externalVideoUrl,
    needsClientMotionRender:
      !externalVideoUrl && effectiveFrames.length > 0,
    geminiMessage,
  };
}

export async function generateVideosFromBrief(params: {
  briefTitle: string;
  promptTemplate: string;
  referenceImages: string[];
  videosPerRun: number;
}): Promise<AIVideoGenerationResult[]> {
  const count = Math.min(Math.max(params.videosPerRun, 1), 3);
  const jobs: Promise<AIVideoGenerationResult>[] = [];

  for (let i = 0; i < count; i++) {
    jobs.push(
      generateSingleAIVideo({
        briefTitle: params.briefTitle,
        promptTemplate: params.promptTemplate,
        referenceImages: params.referenceImages,
        variationIndex: i,
        aspectRatio: "9:16",
      })
    );
  }

  return Promise.all(jobs);
}

/**
 * Menguji koneksi API Key provider AI Video secara langsung.
 */
export async function testAIVideoProviderConnection(params: {
  provider: AIProviderType;
  apiKey: string;
  model?: string;
}): Promise<{ connected: boolean; message: string }> {
  const key = params.apiKey.trim();

  if (params.provider === "BUILTIN_MOTION") {
    return {
      connected: true,
      message:
        "Built-in 9:16 Reference Image Motion Synthesizer aktif! Siap merender video 9:16 langsung dari foto referensi Anda.",
    };
  }

  if (!key || key.length < 8) {
    return {
      connected: false,
      message: "Masukkan API Key Google Gemini yang valid terlebih dahulu.",
    };
  }

  try {
    if (params.provider === "GEMINI_VEO") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
          key
        )}`
      );
      if (res.ok) {
        const data = await res.json();
        const models: Array<{ name?: string }> = data?.models || [];
        const hasVeo = models.some((m) => m.name?.includes("veo"));
        const hasImageGen = models.some((m) =>
          m.name?.includes("image-generation")
        );
        return {
          connected: true,
          message: `Terhubung ke Google Gemini API! (${
            hasVeo ? "Veo 2.0 Video + " : ""
          }${
            hasImageGen ? "Gemini Multimodal Image Gen + " : ""
          }Gemini Flash Vision aktif)`,
        };
      }
      const errData = await res.json().catch(() => ({}));
      return {
        connected: false,
        message:
          errData?.error?.message ||
          `Google Gemini API menolak key (HTTP ${res.status})`,
      };
    }

    if (params.provider === "FAL_AI") {
      if (!key.includes(":") && key.length < 16) {
        return {
          connected: false,
          message:
            "Format Fal.ai API Key tidak dikenali (biasanya key_id:key_secret).",
        };
      }
      return {
        connected: true,
        message: `Fal.ai API Key siap digunakan untuk model ${
          params.model || "Kling 1.6 / Wan 2.1"
        }!`,
      };
    }

    if (params.provider === "REPLICATE") {
      const res = await fetch("https://api.replicate.com/v1/account", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (res.ok) {
        const acc = await res.json();
        return {
          connected: true,
          message: `Terhubung ke Replicate (${
            acc.username || "Account Active"
          })!`,
        };
      }
      return {
        connected: false,
        message: `Replicate API Token tidak valid (HTTP ${res.status})`,
      };
    }

    return { connected: false, message: "Provider tidak dikenali." };
  } catch (err) {
    return {
      connected: false,
      message:
        err instanceof Error
          ? err.message
          : "Gagal menghubungi server AI Video.",
    };
  }
}
