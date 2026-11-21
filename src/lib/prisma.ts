import fs from "fs";
import path from "path";
import {
  DEFAULT_AI_EMPLOYEES,
  AiEmployeeSeed,
} from "../../prisma/seed";

export function isDatabaseConfigured(): boolean {
  return false;
}

export type AIProviderType =
  | "GEMINI_VEO"
  | "FAL_AI"
  | "REPLICATE"
  | "BUILTIN_MOTION";

export interface AISettingsRecord {
  provider: AIProviderType;
  apiKey: string;
  model: string;
  aspectRatio: "9:16";
  durationSeconds: number;
  updatedAt: string;
}

export interface BriefTemplateRecord {
  id: string;
  userId: string;
  title: string;
  promptTemplate: string;
  referenceImages: string[];
  videosPerRun: number;
  intervalHours: number;
  isActive: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentItemRecord {
  id: string;
  userId: string;
  briefTemplateId: string | null;
  title: string;
  caption: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  referenceImages?: string[];
  source: "AI_GENERATED" | "MANUAL_UPLOAD";
  status: "PROCESSING" | "READY" | "SCHEDULED" | "PUBLISHED" | "FAILED";
  createdAt: string;
  updatedAt: string;
}

export interface ConnectedAccountRecord {
  id: string;
  userId: string;
  provider: "REPLIZ" | "CUSTOM";
  platform: "TIKTOK" | "SHOPEE";
  accountName: string;
  apiKey: string;
  externalAccountId: string;
  isConnected: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublishLogRecord {
  id: string;
  contentItemId: string;
  connectedAccountId: string;
  platform: "TIKTOK" | "SHOPEE";
  status: "PENDING" | "SUCCESS" | "FAILED";
  scheduledAt: string | null;
  publishedAt: string | null;
  responseLog: Record<string, unknown>;
  createdAt: string;
}

export type AiEmployeeRecord = AiEmployeeSeed & {
  overtimeActive?: boolean;
};

export interface MeetingSessionRecord {
  id: string;
  title: string;
  topic: string;
  participantIds: string[];
  summary: string | null;
  createdAt: string;
}

export interface MeetingMessageRecord {
  id: string;
  sessionId: string;
  senderType: "CEO" | "AI_EMPLOYEE";
  employeeId: string | null;
  content: string;
  metadata?: {
    suggestedBrief?: {
      title: string;
      promptTemplate: string;
    };
    suggestedTicket?: {
      title: string;
      type: "BUG" | "FEATURE";
      category: "FRONTEND" | "BACKEND" | "ARCHITECTURE" | "QA";
      description: string;
      suggestedPatch?: string;
    };
    codeSnippet?: string;
    isDirectChat?: boolean;
  };
  createdAt: string;
}

export type EmployeeActionType =
  | "BRIEF_CREATED"
  | "CONTENT_GENERATED"
  | "VIDEO_SCHEDULED"
  | "MEETING_NOTE"
  | "BUG_DIAGNOSED"
  | "SYSTEM_CHECK"
  | "CLOCK_IN"
  | "CLOCK_OUT";

export interface EmployeeActivityRecord {
  id: string;
  employeeId: string;
  actionType: EmployeeActionType;
  title: string;
  description: string;
  status: "IN_PROGRESS" | "COMPLETED" | "FAILED";
  relatedEntityId: string | null;
  durationMs: number | null;
  createdAt: string;
}

export interface SystemLogRecord {
  id: string;
  level: "INFO" | "WARN" | "ERROR";
  source: "CRON" | "REPLIZ" | "STORAGE" | "UI" | "API";
  message: string;
  stackTrace: string | null;
  isResolved: boolean;
  createdAt: string;
}

export interface ItTicketRecord {
  id: string;
  title: string;
  type: "BUG" | "FEATURE";
  category: "FRONTEND" | "BACKEND" | "ARCHITECTURE" | "QA";
  description: string;
  assignedToId: string;
  aiDiagnosis: string | null;
  suggestedPatch: string | null;
  reviewNote: string | null;
  status: "OPEN" | "ANALYZING" | "IN_REVIEW" | "RESOLVED";
  createdAt: string;
}

export interface DirectChatMessageRecord {
  id: string;
  employeeId: string;
  senderType: "CEO" | "AI_EMPLOYEE";
  content: string;
  createdAt: string;
}

export interface LocalStoreData {
  aiSettings?: AISettingsRecord;
  briefTemplates: BriefTemplateRecord[];
  contentItems: ContentItemRecord[];
  connectedAccounts: ConnectedAccountRecord[];
  publishLogs: PublishLogRecord[];
  aiEmployees?: AiEmployeeRecord[];
  meetingSessions?: MeetingSessionRecord[];
  meetingMessages?: MeetingMessageRecord[];
  employeeActivities?: EmployeeActivityRecord[];
  systemLogs?: SystemLogRecord[];
  itTickets?: ItTicketRecord[];
  directChats?: DirectChatMessageRecord[];
}

const STORE_PATH = path.join(process.cwd(), ".local-ai-platform-store.json");

export function getDefaultAISettings(): AISettingsRecord {
  const envKey =
    process.env.AI_VIDEO_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.FAL_KEY ||
    process.env.REPLICATE_API_TOKEN ||
    "";
  let defaultProvider: AIProviderType = "BUILTIN_MOTION";
  let defaultModel = "motion-lookbook-9x16";

  if (process.env.FAL_KEY) {
    defaultProvider = "FAL_AI";
    defaultModel = "fal-ai/kling-video/v1.6/standard/image-to-video";
  } else if (process.env.REPLICATE_API_TOKEN) {
    defaultProvider = "REPLICATE";
    defaultModel = "wan-video/wan-2.1-i2v-480p";
  } else if (envKey) {
    defaultProvider = "GEMINI_VEO";
    defaultModel = "gemini-3.1-flash-image";
  }

  return {
    provider: defaultProvider,
    apiKey: envKey,
    model: defaultModel,
    aspectRatio: "9:16",
    durationSeconds: 15,
    updatedAt: new Date().toISOString(),
  };
}

function createInitialActivities(now: Date): EmployeeActivityRecord[] {
  const minsAgo = (m: number) =>
    new Date(now.getTime() - m * 60 * 1000).toISOString();

  return [
    {
      id: "act_seed_1",
      employeeId: "emp_ibul",
      actionType: "CLOCK_IN",
      title: "Clock-In Shift 12:00 WIB & Daily Briefing",
      description:
        "Ibul membuka operasional Virtual Office pukul 12:00 WIB dan menyelaraskan target produksi video 9:16 serta jadwal Repliz hari ini.",
      status: "COMPLETED",
      relatedEntityId: "/office",
      durationMs: 1200,
      createdAt: minsAgo(95),
    },
    {
      id: "act_seed_2",
      employeeId: "emp_qowiy",
      actionType: "BRIEF_CREATED",
      title: "Riset Hook 3 Detik OOTD & Skincare FYP",
      description:
        "Qowiy menganalisis 15 tren video TikTok Shop & Shopee Video: merekomendasikan format lookbook statis 9:16 dengan transisi 360-spin.",
      status: "COMPLETED",
      relatedEntityId: "/briefs",
      durationMs: 3400,
      createdAt: minsAgo(75),
    },
    {
      id: "act_seed_3",
      employeeId: "emp_bela",
      actionType: "CONTENT_GENERATED",
      title: "Menyusun Prompt & Copywriting Siklus 6 Jam",
      description:
        "Bela menghasilkan 3 variasi prompt template dan caption ber-CTA keranjang kuning untuk brief OOTD & Skincare Glow Serum.",
      status: "COMPLETED",
      relatedEntityId: "/briefs",
      durationMs: 4200,
      createdAt: minsAgo(52),
    },
    {
      id: "act_seed_4",
      employeeId: "emp_apta",
      actionType: "CONTENT_GENERATED",
      title: "Quality Control Visual 9:16 di Content Storage",
      description:
        "Apta memverifikasi rasio 9:16 HD (720x1280), pencahayaan foto referensi, dan kelayakan visual sebelum masuk antrean publish.",
      status: "COMPLETED",
      relatedEntityId: "/storage",
      durationMs: 2800,
      createdAt: minsAgo(38),
    },
    {
      id: "act_seed_5",
      employeeId: "emp_angga",
      actionType: "VIDEO_SCHEDULED",
      title: "Distribusi Multi-Channel via Repliz Gateway",
      description:
        "Angga menjadwalkan publikasi otomatis ke akun TikTok @glucocare.official.id & Shopee Video Official Mall pada jam prime-time.",
      status: "COMPLETED",
      relatedEntityId: "/storage",
      durationMs: 1900,
      createdAt: minsAgo(25),
    },
    {
      id: "act_seed_6",
      employeeId: "emp_faiz",
      actionType: "BUG_DIAGNOSED",
      title: "Optimasi Pipeline Gemini Vision & Supabase Storage",
      description:
        "Faiz menyambungkan konversi foto referensi Supabase Storage ke Base64 inlineData untuk Gemini 2.5/3.6 Flash Vision.",
      status: "COMPLETED",
      relatedEntityId: "/office/it-desk",
      durationMs: 5100,
      createdAt: minsAgo(14),
    },
    {
      id: "act_seed_7",
      employeeId: "emp_hana",
      actionType: "SYSTEM_CHECK",
      title: "Audit Real-Time SystemLog & Endpoint Health",
      description:
        "Hana menjalankan pemeriksaan otomatis pada /api/briefs, /api/storage, /api/publish, dan /api/cron/generate-content.",
      status: "IN_PROGRESS",
      relatedEntityId: "/office/it-desk",
      durationMs: 1500,
      createdAt: minsAgo(4),
    },
  ];
}

function createInitialSystemLogs(now: Date): SystemLogRecord[] {
  const minsAgo = (m: number) =>
    new Date(now.getTime() - m * 60 * 1000).toISOString();

  return [
    {
      id: "syslog_seed_1",
      level: "WARN",
      source: "API",
      message:
        "Gemini Image Generation (gemini-2.5-flash-image) returned HTTP 429 Free Tier limit: 0 — auto-fallback ke Gemini 2.5 Flash Vision + 9:16 HD Lookbook Synthesizer.",
      stackTrace:
        "QuotaFailure: GenerateContentInputTokensPerModelPerMinute-FreeTier (limit: 0) at src/lib/ai-video.ts:368:19",
      isResolved: false,
      createdAt: minsAgo(32),
    },
    {
      id: "syslog_seed_2",
      level: "WARN",
      source: "STORAGE",
      message:
        "Supabase RLS policy 42501 terdeteksi saat memakai publishable key tanpa service_role — hybrid dual-store sync aktif otomatis.",
      stackTrace:
        "PostgrestError: new row violates row-level security policy for table \"brief_templates\" at src/app/api/briefs/route.ts:144:11",
      isResolved: true,
      createdAt: minsAgo(48),
    },
    {
      id: "syslog_seed_3",
      level: "INFO",
      source: "CRON",
      message:
        "Siklus Cron 6 Jam berhasil mengeksekusi brief aktif dan menyimpan output 9:16 ke Content Storage.",
      stackTrace: null,
      isResolved: true,
      createdAt: minsAgo(60),
    },
    {
      id: "syslog_seed_4",
      level: "INFO",
      source: "REPLIZ",
      message:
        "Repliz Multi-Channel Publisher terhubung ke 2 akun aktif (TikTok & Shopee Video).",
      stackTrace: null,
      isResolved: true,
      createdAt: minsAgo(85),
    },
  ];
}

function createInitialItTickets(now: Date): ItTicketRecord[] {
  const minsAgo = (m: number) =>
    new Date(now.getTime() - m * 60 * 1000).toISOString();

  return [
    {
      id: "ticket_seed_1",
      title: "Sinkronisasi Hybrid Supabase RLS & Local Store Fallback",
      type: "BUG",
      category: "BACKEND",
      description:
        "Saat environment hanya menyediakan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY dan RLS aktif, insert ke Supabase ditolak 42501 sementara SELECT mengembalikan array kosong.",
      assignedToId: "emp_faiz",
      aiDiagnosis:
        "Hana mendeteksi error 42501 pada log Supabase. Faiz menemukan bahwa GET endpoint sebelumnya langsung me-return hasil kosong dari Supabase tanpa menggabungkan data yang tersimpan di Local Store fallback.",
      suggestedPatch: `// src/app/api/briefs/route.ts
const seenIds = new Set(dbBriefs.map((b) => b.id));
const merged = [
  ...dbBriefs,
  ...localBriefs.filter((b) => !seenIds.has(b.id)),
];
return NextResponse.json({ briefs: merged, provider: "supabase" });`,
      reviewNote:
        "Reviewed by Bintang Aulia (Lead IT): Arsitektur dual-store merge aman, bebas kehilangan data, dan tetap kompatibel penuh saat policy RLS Supabase diaktifkan.",
      status: "RESOLVED",
      createdAt: minsAgo(55),
    },
    {
      id: "ticket_seed_2",
      title: "Perbaikan Prerender Date.now() & React 19 Hydration di Dashboard",
      type: "BUG",
      category: "FRONTEND",
      description:
        "Next.js 16.4.0 Turbopack mendeteksi pemanggilan Date.now() sinkron di dalam useMemo pada Client Component src/app/page.tsx.",
      assignedToId: "emp_fikri",
      aiDiagnosis:
        "Hana mereproduksi error Blocking Route pada route '/'. Fikri memindahkan seluruh kalkulasi waktu Date.now() dan countdown timer 6 jam ke dalam lifecycle useEffect client-only.",
      suggestedPatch: `// src/app/page.tsx
useEffect(() => {
  const timer = setInterval(() => {
    const now = Date.now();
    // Hitung selisih waktu menuju jadwal cron 6 jam berikutnya di client
  }, 1000);
  return () => clearInterval(timer);
}, [activeBriefs]);`,
      reviewNote:
        "Reviewed by Bintang Aulia (Lead IT): Lulus tsc --noEmit dan eslint tanpa hydration mismatch.",
      status: "RESOLVED",
      createdAt: minsAgo(40),
    },
    {
      id: "ticket_seed_3",
      title: "Auto-Retry & Quota Guard untuk Google Gemini Multimodal API",
      type: "FEATURE",
      category: "ARCHITECTURE",
      description:
        "Tambahkan fallback berjenjang antara Gemini 3.6/2.5 Flash Vision, Veo Video Engine, dan 9:16 HD Lookbook Canvas Synthesizer ketika kuota model image/video mencapai batas Free Tier.",
      assignedToId: "emp_bintang",
      aiDiagnosis:
        "Bintang merancang pipeline 3 lapis di src/lib/ai-video.ts agar copywriting & analisis foto referensi tetap diproses oleh Gemini Flash Vision meskipun endpoint Veo/Image sedang rate-limited.",
      suggestedPatch: `// src/lib/ai-video.ts
const candidateModels = [
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-2.5-flash",
];
// Otomatis analisis foto referensi via inlineData Base64`,
      reviewNote:
        "Reviewed by Bintang Aulia (Lead IT): Siap digunakan produksi, latensi rata-rata < 2.4 detik.",
      status: "IN_REVIEW",
      createdAt: minsAgo(18),
    },
  ];
}

function createInitialMeetings(now: Date): {
  sessions: MeetingSessionRecord[];
  messages: MeetingMessageRecord[];
} {
  const minsAgo = (m: number) =>
    new Date(now.getTime() - m * 60 * 1000).toISOString();

  const sessionId = "meet_seed_1";
  return {
    sessions: [
      {
        id: sessionId,
        title: "Rapat Strategi Konten OOTD 9:16 & Stabilitas Pipeline AI",
        topic:
          "Optimasi kualitas video lookbook 9:16 dari foto referensi, jadwal Repliz TikTok/Shopee, dan kesiapan sistem IT",
        participantIds: [
          "emp_ibul",
          "emp_qowiy",
          "emp_bela",
          "emp_apta",
          "emp_angga",
          "emp_bintang",
          "emp_faiz",
        ],
        summary:
          "1. Ibul menetapkan target 3 variasi video 9:16 per brief aktif setiap 6 jam.\n2. Bela & Apta menyempurnakan prompt lookbook 15 detik dengan kamera tripod statis dan 4 babak gerakan.\n3. Faiz & Bintang memastikan integrasi Gemini Vision API + HD 720x1280 synthesizer bebas watermark.\n4. Angga menjadwalkan distribusi otomatis ke TikTok & Shopee Video pada pukul 19:00 WIB.",
        createdAt: minsAgo(50),
      },
    ],
    messages: [
      {
        id: "mmsg_seed_1",
        sessionId,
        senderType: "CEO",
        employeeId: null,
        content:
          "Tim, pastikan hasil generate video OOTD 9:16 benar-benar bersih, sesuai foto referensi, dan siap di-publish ke TikTok & Shopee hari ini.",
        createdAt: minsAgo(49),
      },
      {
        id: "mmsg_seed_2",
        sessionId,
        senderType: "AI_EMPLOYEE",
        employeeId: "emp_ibul",
        content:
          "Siap CEO! Saya sudah koordinasikan lintas departemen. @Bela dan @Apta menangani ketajaman prompt lookbook & kurasi visual 9:16, sedangkan @Faiz dan @Bintang sudah menghubungkan Gemini Vision API langsung ke foto referensi Supabase Storage.",
        createdAt: minsAgo(48),
      },
      {
        id: "mmsg_seed_3",
        sessionId,
        senderType: "AI_EMPLOYEE",
        employeeId: "emp_bela",
        content:
          "Saya sudah menyiapkan template prompt Lookbook 9:16 15 detik dengan kamera statis (0-3s walk back, 3-6s confident pose, 6-11s 360 spin showcase, 11-15s walk forward) lengkap dengan hook & CTA keranjang kuning. CEO bisa langsung klik tombol di bawah untuk menyimpannya ke AI Brief!",
        metadata: {
          suggestedBrief: {
            title: "OOTD Lookbook 9:16 — Full Body Spin & Detail Showcase",
            promptTemplate:
              "Vertical 9:16 aspect ratio, 15-second continuous single-take OOTD lookbook video. Fixed tripod shot, completely motionless camera locked in one exact position. Subject wears the exact outfit and shoes from the uploaded reference images inside the exact reference location. (0-3s) walks backward to center full-body frame, (3-6s) relaxed confident pose, (6-11s) smooth 360-degree spin showcasing outfit fit, (11-15s) walks forward with natural fabric movement.",
          },
        },
        createdAt: minsAgo(47),
      },
      {
        id: "mmsg_seed_4",
        sessionId,
        senderType: "AI_EMPLOYEE",
        employeeId: "emp_faiz",
        content:
          "Dari sisi backend IT Server Room, saya sudah mengaktifkan pipeline Gemini Flash Vision untuk membaca foto referensi + HD 720x1280 video synthesizer tanpa watermark. Jika ada kendala kuota API atau butuh patch tambahan, klik tombol tiket di bawah.",
        metadata: {
          suggestedTicket: {
            title: "Monitoring Kuota Gemini API & Optimasi Bitrate Video 9:16",
            type: "FEATURE",
            category: "BACKEND",
            description:
              "Pantau response time Gemini API dan pastikan video 9:16 yang diunggah ke Supabase Storage memiliki bitrate minimal 4.2 Mbps.",
            suggestedPatch:
              "const recorder = new MediaRecorder(stream, { mimeType: selectedMime, videoBitsPerSecond: 4_200_000 });",
          },
        },
        createdAt: minsAgo(46),
      },
    ],
  };
}

function createInitialSeed(): LocalStoreData {
  const now = new Date();
  const twoHoursAgo = new Date(
    now.getTime() - 2 * 60 * 60 * 1000
  ).toISOString();
  const fourHoursFromNow = new Date(
    now.getTime() + 4 * 60 * 60 * 1000
  ).toISOString();
  const oneHourAgo = new Date(now.getTime() - 1 * 60 * 60 * 1000).toISOString();
  const fiveHoursFromNow = new Date(
    now.getTime() + 5 * 60 * 60 * 1000
  ).toISOString();
  const initialMeetings = createInitialMeetings(now);

  return {
    aiSettings: getDefaultAISettings(),
    briefTemplates: [
      {
        id: "brief_seed_1",
        userId: "user_default",
        title: "GlucoCare Glucometer Kit — Edukasi & Soft Selling",
        promptTemplate:
          "Buat video vertikal 9:16 berdurasi 15 detik dengan hook 3 detik pertama tentang pentingnya cek gula darah & kondisi kaki sebelum tidur. Tampilkan produk GlucoCare dengan pencahayaan warm aesthetic, transisi cepat, subtitle bold di tengah layar, dan CTA keranjang kuning di akhir.",
        referenceImages: [
          "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80",
          "https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=600&auto=format&fit=crop&q=80",
          "https://images.unsplash.com/photo-1505751172876-fa1923c5c528?w=600&auto=format&fit=crop&q=80",
        ],
        videosPerRun: 2,
        intervalHours: 6,
        isActive: true,
        lastRunAt: twoHoursAgo,
        nextRunAt: fourHoursFromNow,
        createdAt: twoHoursAgo,
        updatedAt: twoHoursAgo,
      },
      {
        id: "brief_seed_2",
        userId: "user_default",
        title: "Skincare Glow Serum — Before After UGC Hook",
        promptTemplate:
          "Gaya UGC creator wanita di depan cermin kamar mandi dengan lighting natural. Tunjukkan tekstur serum yang ringan dan cepat meresap, overlay teks masalah kulit kusam, diikuti hasil kulit glowing dan sehat. Tambahkan call-to-action klaim voucher flash sale Shopee & TikTok.",
        referenceImages: [
          "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=600&auto=format&fit=crop&q=80",
          "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=600&auto=format&fit=crop&q=80",
        ],
        videosPerRun: 3,
        intervalHours: 6,
        isActive: true,
        lastRunAt: oneHourAgo,
        nextRunAt: fiveHoursFromNow,
        createdAt: oneHourAgo,
        updatedAt: oneHourAgo,
      },
      {
        id: "brief_seed_3",
        userId: "user_default",
        title: "Smartwatch Sport AMOLED — Unboxing Cepat",
        promptTemplate:
          "Video POV tangan melakukan unboxing smartwatch AMOLED di meja minimalis gelap dengan aksen lampu neon indigo. Sorot fitur detak jantung, notifikasi WhatsApp, dan ketahanan air.",
        referenceImages: [
          "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80",
        ],
        videosPerRun: 1,
        intervalHours: 6,
        isActive: false,
        lastRunAt: null,
        nextRunAt: null,
        createdAt: twoHoursAgo,
        updatedAt: twoHoursAgo,
      },
    ],
    contentItems: [
      {
        id: "content_seed_1",
        userId: "user_default",
        briefTemplateId: "brief_seed_1",
        title: "Cara Cek Kaki Sebelum Tidur — GlucoCare #1",
        caption:
          "Jangan abaikan kesemutan di malam hari! Cek rutin dengan GlucoCare Kit dari rumah. Klik keranjang kuning sekarang! 🩺✨ #glucocare #edukasikesehatan #tiktokshop #fyp",
        videoUrl:
          "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        thumbnailUrl:
          "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80",
        source: "AI_GENERATED",
        status: "PUBLISHED",
        createdAt: twoHoursAgo,
        updatedAt: oneHourAgo,
      },
      {
        id: "content_seed_2",
        userId: "user_default",
        briefTemplateId: "brief_seed_2",
        title: "Skincare Glow Serum — UGC Glass Skin Routine #1",
        caption:
          "Rahasia kulit sehat lembap seharian tanpa lengket ✨ Cek promo bundling hari ini di keranjang oren & kuning! #skincareroutine #glowserum #racunshopee #fyp",
        videoUrl:
          "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
        thumbnailUrl:
          "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=600&auto=format&fit=crop&q=80",
        source: "AI_GENERATED",
        status: "READY",
        createdAt: oneHourAgo,
        updatedAt: oneHourAgo,
      },
    ],
    connectedAccounts: [
      {
        id: "acc_seed_tiktok_1",
        userId: "user_default",
        provider: "REPLIZ",
        platform: "TIKTOK",
        accountName: "@glucocare.official.id",
        apiKey: "rplz_live_98a7bc65d4e3f2a1",
        externalAccountId: "repliz_tt_98A7_01",
        isConnected: true,
        createdAt: twoHoursAgo,
        updatedAt: twoHoursAgo,
      },
      {
        id: "acc_seed_shopee_1",
        userId: "user_default",
        provider: "REPLIZ",
        platform: "SHOPEE",
        accountName: "GlucoCare Official Mall (Shopee Video)",
        apiKey: "rplz_live_98a7bc65d4e3f2a1",
        externalAccountId: "repliz_sp_98A7_01",
        isConnected: true,
        createdAt: twoHoursAgo,
        updatedAt: twoHoursAgo,
      },
    ],
    publishLogs: [
      {
        id: "log_seed_1",
        contentItemId: "content_seed_1",
        connectedAccountId: "acc_seed_tiktok_1",
        platform: "TIKTOK",
        status: "SUCCESS",
        scheduledAt: null,
        publishedAt: oneHourAgo,
        responseLog: {
          provider: "REPLIZ",
          externalPostId: "rplz_tiktok_889231",
          message: "Published to TikTok via Repliz API",
        },
        createdAt: oneHourAgo,
      },
    ],
    aiEmployees: DEFAULT_AI_EMPLOYEES,
    meetingSessions: initialMeetings.sessions,
    meetingMessages: initialMeetings.messages,
    employeeActivities: createInitialActivities(now),
    systemLogs: createInitialSystemLogs(now),
    itTickets: createInitialItTickets(now),
    directChats: [],
  };
}

export function readLocalStore(): LocalStoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const seed = createInitialSeed();
      fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), "utf-8");
      return seed;
    }
    const raw = fs.readFileSync(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as LocalStoreData;
    const now = new Date();
    let dirty = false;

    if (!parsed.aiSettings) {
      parsed.aiSettings = getDefaultAISettings();
      dirty = true;
    }
    if (!Array.isArray(parsed.aiEmployees) || parsed.aiEmployees.length === 0) {
      parsed.aiEmployees = DEFAULT_AI_EMPLOYEES;
      dirty = true;
    }
    if (!Array.isArray(parsed.employeeActivities)) {
      parsed.employeeActivities = createInitialActivities(now);
      dirty = true;
    }
    if (!Array.isArray(parsed.systemLogs)) {
      parsed.systemLogs = createInitialSystemLogs(now);
      dirty = true;
    }
    if (!Array.isArray(parsed.itTickets)) {
      parsed.itTickets = createInitialItTickets(now);
      dirty = true;
    }
    if (!Array.isArray(parsed.meetingSessions)) {
      const m = createInitialMeetings(now);
      parsed.meetingSessions = m.sessions;
      parsed.meetingMessages = m.messages;
      dirty = true;
    }
    if (!Array.isArray(parsed.meetingMessages)) {
      parsed.meetingMessages = [];
      dirty = true;
    }
    if (!Array.isArray(parsed.directChats)) {
      parsed.directChats = [];
      dirty = true;
    }

    if (dirty) {
      writeLocalStore(parsed);
    }

    return parsed;
  } catch {
    return createInitialSeed();
  }
}

export function writeLocalStore(data: LocalStoreData): void {
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch {
    // Ignore write errors
  }
}

export function getAISettings(): AISettingsRecord {
  const store = readLocalStore();
  const base = store.aiSettings || getDefaultAISettings();
  const envGemini = (process.env.GEMINI_API_KEY || "").trim();
  if (!base.apiKey && envGemini) {
    return {
      ...base,
      provider: "GEMINI_VEO",
      apiKey: envGemini,
      model:
        base.model && base.model !== "motion-lookbook-9x16"
          ? base.model
          : "gemini-3.1-flash-image",
    };
  }
  return base;
}

export function saveAISettings(
  partial: Partial<AISettingsRecord>
): AISettingsRecord {
  const store = readLocalStore();
  const current = store.aiSettings || getDefaultAISettings();
  const updated: AISettingsRecord = {
    ...current,
    ...partial,
    updatedAt: new Date().toISOString(),
  };
  store.aiSettings = updated;
  writeLocalStore(store);
  return updated;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const prisma: Record<string, any> = {};
