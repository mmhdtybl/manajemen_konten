export type SupportedPlatform = "TIKTOK" | "SHOPEE";

export interface ExternalConnectedAccount {
  externalAccountId: string;
  accountName: string;
  platform: SupportedPlatform;
  avatarUrl?: string;
  isConnected: boolean;
}

export interface PublishVideoPayload {
  apiKey: string;
  externalAccountId: string;
  platform: SupportedPlatform;
  videoUrl: string;
  title: string;
  caption: string;
  scheduledAt?: string | null;
}

export interface PublishVideoResponse {
  success: boolean;
  status: "SUCCESS" | "PENDING" | "FAILED";
  externalPostId?: string;
  platform: SupportedPlatform;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  message: string;
  rawResponse: Record<string, unknown>;
}

export interface ConnectionTestResult {
  connected: boolean;
  provider: string;
  message: string;
  accounts: ExternalConnectedAccount[];
}

/**
 * Interface modular agar di masa depan mudah menambah provider selain Repliz
 * (misal: TikTok Direct OAuth, Shopee Open Platform Direct, Publer, Metricool).
 */
export interface PublisherProvider {
  readonly providerName: "REPLIZ" | "CUSTOM";
  testConnection(apiKey: string): Promise<ConnectionTestResult>;
  listAccounts(apiKey: string): Promise<ExternalConnectedAccount[]>;
  publishVideo(payload: PublishVideoPayload): Promise<PublishVideoResponse>;
}

interface ReplizAccountDoc {
  _id: string;
  name?: string;
  username?: string;
  type: string;
  isConnected: boolean;
}

export class ReplizPublisherProvider implements PublisherProvider {
  readonly providerName = "REPLIZ" as const;
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl =
      baseUrl || process.env.REPLIZ_API_BASE_URL || "https://api.repliz.com";
  }

  /** Kredensial berformat "AccessKey:SecretKey" (Repliz → Settings → Public API). */
  private authHeader(apiKey: string): string {
    return `Basic ${Buffer.from(apiKey.trim()).toString("base64")}`;
  }

  private async request(
    apiKey: string,
    path: string,
    init?: { method: string; body: unknown }
  ): Promise<unknown> {
    if (!apiKey.includes(":")) {
      throw new Error(
        "Format kredensial salah. Isi dengan AccessKey:SecretKey dari Repliz → Settings → Public API."
      );
    }
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        Authorization: this.authHeader(apiKey),
        "Content-Type": "application/json",
      },
      body: init ? JSON.stringify(init.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail =
        (data as { message?: string; error?: string })?.message ||
        (data as { error?: string })?.error ||
        "";
      const hint =
        res.status === 401
          ? "Access/Secret Key salah."
          : res.status === 402
          ? "Paket Repliz Anda tidak mencakup API ini (Account: Standard+, Schedule: Premium+)."
          : "";
      throw new Error(
        `Repliz menolak request (${res.status}). ${hint} ${detail}`.trim()
      );
    }
    return data;
  }

  async testConnection(apiKey: string): Promise<ConnectionTestResult> {
    try {
      const accounts = await this.listAccounts(apiKey);
      return {
        connected: true,
        provider: "REPLIZ",
        message: `Terhubung ke Repliz (${accounts.length} akun TikTok & Shopee ditemukan).`,
        accounts,
      };
    } catch (error) {
      return {
        connected: false,
        provider: "REPLIZ",
        message:
          error instanceof Error ? error.message : "Gagal menghubungi Repliz.",
        accounts: [],
      };
    }
  }

  async listAccounts(apiKey: string): Promise<ExternalConnectedAccount[]> {
    const data = (await this.request(
      apiKey,
      "/public/account?page=1&limit=100&types[]=tiktok&types[]=shopee"
    )) as { docs?: ReplizAccountDoc[] };

    return (data.docs ?? [])
      .filter((a) => a.type === "tiktok" || a.type === "shopee")
      .map((a) => ({
        externalAccountId: a._id,
        accountName: a.username ? `@${a.username}` : a.name || a._id,
        platform: a.type === "tiktok" ? ("TIKTOK" as const) : ("SHOPEE" as const),
        isConnected: a.isConnected,
      }));
  }

  /** URL login platform (TikTok/Shopee) untuk OAuth Repliz. Butuh paket Gold+. */
  async getAuthorizeUrl(
    apiKey: string,
    platform: SupportedPlatform,
    redirect: string
  ): Promise<string> {
    const data = (await this.request(
      apiKey,
      `/public/account/${platform.toLowerCase()}/authorize?redirect=${encodeURIComponent(redirect)}`
    )) as { url?: string };
    if (!data.url) throw new Error("Repliz tidak mengembalikan URL otorisasi.");
    return data.url;
  }

  /** Menyelesaikan OAuth dengan `code` dari redirect; mengembalikan accountId Repliz. */
  async connectAccount(
    apiKey: string,
    platform: SupportedPlatform,
    code: string
  ): Promise<string> {
    const data = (await this.request(
      apiKey,
      `/public/account/${platform.toLowerCase()}/connect`,
      { method: "POST", body: { code } }
    )) as { accountId?: string };
    if (!data.accountId) throw new Error("Repliz tidak mengembalikan accountId.");
    return data.accountId;
  }

  async publishVideo(
    payload: PublishVideoPayload
  ): Promise<PublishVideoResponse> {
    const fail = (message: string, raw: Record<string, unknown> = {}) => ({
      success: false,
      status: "FAILED" as const,
      platform: payload.platform,
      message,
      rawResponse: { provider: "REPLIZ", ...raw },
    });

    if (!/^https?:\/\//.test(payload.videoUrl || "")) {
      return fail(
        "URL video harus publik (https://...). Video lokal atau kosong tidak bisa diambil TikTok/Shopee.",
        { error: "VIDEO_URL_NOT_PUBLIC" }
      );
    }

    const isScheduled = Boolean(
      payload.scheduledAt && new Date(payload.scheduledAt).getTime() > Date.now()
    );
    const scheduleAt = isScheduled
      ? new Date(payload.scheduledAt!).toISOString()
      : new Date().toISOString();
    // Shopee mewajibkan deskripsi 1–150 karakter; TikTok maksimal 2200.
    const description = payload.caption.slice(
      0,
      payload.platform === "SHOPEE" ? 150 : 2200
    );

    try {
      const data = (await this.request(payload.apiKey, "/public/schedule", {
        method: "POST",
        body: {
          title: payload.title.slice(0, 90),
          description,
          type: "video",
          medias: [{ type: "video", url: payload.videoUrl }],
          accountId: payload.externalAccountId,
          scheduleAt,
        },
      })) as { scheduleId?: string };

      return {
        success: true,
        status: "PENDING",
        externalPostId: data.scheduleId,
        platform: payload.platform,
        scheduledAt: scheduleAt,
        publishedAt: null,
        message: isScheduled
          ? `Video dijadwalkan ke ${payload.platform} pada ${new Date(
              scheduleAt
            ).toLocaleString("id-ID")}.`
          : `Video dikirim ke antrean Repliz untuk ${payload.platform} (tayang dalam ±1 menit).`,
        rawResponse: {
          provider: "REPLIZ",
          scheduleId: data.scheduleId,
          accountId: payload.externalAccountId,
          scheduleAt,
        },
      };
    } catch (error) {
      return fail(
        error instanceof Error ? error.message : "Gagal mengirim ke Repliz",
        { error: "REPLIZ_REQUEST_FAILED" }
      );
    }
  }
}
export const replizPublisher = new ReplizPublisherProvider();

export function maskApiKey(key: string): string {
  const clean = key.trim();
  if (clean.length <= 8) return "â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢";
  return `${clean.slice(0, 4)}â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢${clean.slice(-4)}`;
}


