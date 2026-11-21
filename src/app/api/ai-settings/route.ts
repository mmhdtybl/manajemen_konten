import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAISettings, saveAISettings, AIProviderType } from "@/lib/prisma";
import { testAIVideoProviderConnection } from "@/lib/ai-video";
import { maskApiKey } from "@/lib/publishers/repliz";

const SaveAISettingsSchema = z.object({
  action: z.enum(["SAVE", "TEST"]).default("SAVE"),
  provider: z.enum(["GEMINI_VEO", "FAL_AI", "REPLICATE", "BUILTIN_MOTION"]),
  apiKey: z.string().optional().default(""),
  model: z.string().optional().default("veo-2.0-generate-001"),
  durationSeconds: z.number().int().min(5).max(30).optional().default(15),
});

export async function GET() {
  try {
    const settings = getAISettings();
    return NextResponse.json({
      settings: {
        ...settings,
        maskedApiKey: settings.apiKey ? maskApiKey(settings.apiKey) : "",
        hasApiKey: Boolean(settings.apiKey && settings.apiKey.trim().length > 0),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memuat pengaturan AI Video",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SaveAISettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const current = getAISettings();
    const effectiveKey =
      data.apiKey && !data.apiKey.includes("••••")
        ? data.apiKey.trim()
        : current.apiKey;

    if (data.action === "TEST") {
      const testResult = await testAIVideoProviderConnection({
        provider: data.provider as AIProviderType,
        apiKey: effectiveKey,
        model: data.model,
      });
      return NextResponse.json(testResult, {
        status: testResult.connected ? 200 : 400,
      });
    }

    const updated = saveAISettings({
      provider: data.provider as AIProviderType,
      apiKey: effectiveKey,
      model: data.model,
      durationSeconds: data.durationSeconds,
      aspectRatio: "9:16",
    });

    return NextResponse.json({
      message: "Konfigurasi AI Video Engine berhasil disimpan!",
      settings: {
        ...updated,
        maskedApiKey: updated.apiKey ? maskApiKey(updated.apiKey) : "",
        hasApiKey: Boolean(updated.apiKey && updated.apiKey.trim().length > 0),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan pengaturan AI Video",
      },
      { status: 500 }
    );
  }
}
