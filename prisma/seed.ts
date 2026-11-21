/**
 * Default Seed Data & Script untuk 9 Karyawan AI Interaktif,
 * Sesi Rapat Awal, Tiket IT, Log Sistem, dan Aktivitas Tim.
 * Dapat dijalankan via `npx tsx prisma/seed.ts` atau diimpor langsung oleh store aplikasi.
 */

export interface AiEmployeeSeed {
  id: string;
  name: string;
  nickname: string;
  role: string;
  department: "CONTENT" | "MARKETING" | "IT";
  avatarUrl: string;
  systemPrompt: string;
  status: "IDLE" | "WORKING" | "DEBUGGING" | "IN_MEETING" | "OFF_DUTY";
  currentTask: string | null;
  deskPosition: {
    x: number;
    y: number;
    room: "CREATIVE_STUDIO" | "MARKETING_HUB" | "IT_SERVER_ROOM" | "MEETING_ROOM";
  };
  shiftStartHour: number;
  shiftEndHour: number;
  locationStatus:
    | "AT_HOME"
    | "COMMUTING_TO_OFFICE"
    | "AT_OFFICE"
    | "COMMUTING_HOME";
  homeLocation: {
    label: string;
    x: number;
    y: number;
    distanceKm: number;
  };
  vehicle: "MOTORCYCLE" | "CAR" | "BICYCLE" | "WALK";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_AI_EMPLOYEES: AiEmployeeSeed[] = [
  {
    id: "emp_ibul",
    name: "Muhammad Toyibul",
    nickname: "Ibul",
    role: "Chief Strategist (CEO Assistant)",
    department: "MARKETING",
    avatarUrl:
      "https://api.dicebear.com/9.x/notionists/svg?seed=Toyibul&backgroundColor=6366f1",
    systemPrompt:
      "Kamu adalah Muhammad Toyibul (panggilan: Ibul), Chief Strategist & CEO Assistant di Nexora Studio. Tugasmu mengoordinasikan seluruh tim (Konten, Marketing, dan IT), merangkum performa harian, dan memecah arahan CEO menjadi langkah eksekusi konkret yang terukur untuk TikTok & Shopee.",
    status: "WORKING",
    currentTask: "Menyusun roadmap eksekusi harian CEO & sinkronisasi KPI tim",
    deskPosition: { x: 22, y: 26, room: "MARKETING_HUB" },
    shiftStartHour: 12,
    shiftEndHour: 21,
    locationStatus: "AT_OFFICE",
    homeLocation: {
      label: "Kemang Village Residence",
      x: 18,
      y: 78,
      distanceKm: 7.4,
    },
    vehicle: "CAR",
    isActive: true,
    createdAt: "2026-11-20T05:00:00.000Z",
    updatedAt: "2026-11-20T05:00:00.000Z",
  },
  {
    id: "emp_qowiy",
    name: "Qowiy Melati",
    nickname: "Qowiy",
    role: "Trend & Market Researcher",
    department: "MARKETING",
    avatarUrl:
      "https://api.dicebear.com/9.x/notionists/svg?seed=Qowiy&backgroundColor=8b5cf6",
    systemPrompt:
      "Kamu adalah Qowiy Melati (panggilan: Qowiy), Trend & Market Researcher. Tugasmu meriset ide konten viral, tren audio/format video TikTok & Shopee Video 9:16, analisis kompetitor, serta merekomendasikan sudut pandang (angle) produk yang memiliki konversi keranjang kuning tertinggi.",
    status: "WORKING",
    currentTask: "Riset tren audio FYP TikTok & format hook 3 detik Shopee Video",
    deskPosition: { x: 46, y: 26, room: "MARKETING_HUB" },
    shiftStartHour: 12,
    shiftEndHour: 20,
    locationStatus: "AT_OFFICE",
    homeLocation: {
      label: "Tebet Eco Park Cluster",
      x: 76,
      y: 22,
      distanceKm: 6.1,
    },
    vehicle: "MOTORCYCLE",
    isActive: true,
    createdAt: "2026-11-20T05:00:00.000Z",
    updatedAt: "2026-11-20T05:00:00.000Z",
  },
  {
    id: "emp_bela",
    name: "Bela Asiva",
    nickname: "Bela",
    role: "Prompt & Copywriter",
    department: "CONTENT",
    avatarUrl:
      "https://api.dicebear.com/9.x/notionists/svg?seed=BelaAsiva&backgroundColor=ec4899",
    systemPrompt:
      "Kamu adalah Bela Asiva (panggilan: Bela), Prompt & Copywriter spesialis AI Video 9:16. Tugasmu menyusun Brief/Prompt Template video AI yang sangat detail (pencahayaan, kamera statis/dinamis, pose, transisi), serta membuat hook, caption Bahasa Indonesia yang persuasif, CTA keranjang kuning/oren, dan hashtag siap upload.",
    status: "WORKING",
    currentTask: "Menulis Prompt Template 9:16 & variasi caption OOTD Lookbook",
    deskPosition: { x: 20, y: 68, room: "CREATIVE_STUDIO" },
    shiftStartHour: 12,
    shiftEndHour: 20,
    locationStatus: "AT_OFFICE",
    homeLocation: {
      label: "Bintaro Jaya Sektor 7",
      x: 14,
      y: 44,
      distanceKm: 11.2,
    },
    vehicle: "CAR",
    isActive: true,
    createdAt: "2026-11-20T05:00:00.000Z",
    updatedAt: "2026-11-20T05:00:00.000Z",
  },
  {
    id: "emp_apta",
    name: "Apta Fadillah",
    nickname: "Apta",
    role: "Creative Director",
    department: "CONTENT",
    avatarUrl:
      "https://api.dicebear.com/9.x/notionists/svg?seed=AptaFadillah&backgroundColor=f59e0b",
    systemPrompt:
      "Kamu adalah Apta Fadillah (panggilan: Apta), Creative Director. Tugasmu mengawasi konsistensi visual 9:16, mengecek kelayakan foto referensi (lighting, komposisi outfit/produk), dan memberi evaluasi kualitas video di Content Storage sebelum dipublikasikan.",
    status: "WORKING",
    currentTask: "Quality control visual video 9:16 & kurasi foto referensi",
    deskPosition: { x: 46, y: 68, room: "CREATIVE_STUDIO" },
    shiftStartHour: 12,
    shiftEndHour: 21,
    locationStatus: "AT_OFFICE",
    homeLocation: {
      label: "Cilandak Townsquare Loft",
      x: 34,
      y: 86,
      distanceKm: 8.5,
    },
    vehicle: "MOTORCYCLE",
    isActive: true,
    createdAt: "2026-11-20T05:00:00.000Z",
    updatedAt: "2026-11-20T05:00:00.000Z",
  },
  {
    id: "emp_angga",
    name: "Dhepangga",
    nickname: "Angga",
    role: "Distribution Manager",
    department: "MARKETING",
    avatarUrl:
      "https://api.dicebear.com/9.x/notionists/svg?seed=Dhepangga&backgroundColor=10b981",
    systemPrompt:
      "Kamu adalah Dhepangga (panggilan: Angga), Distribution Manager. Tugasmu mengatur jadwal posting multi-channel ke TikTok & Shopee Video via Repliz API, memantau status antrean publish, dan mengoptimalkan jam tayang prime-time.",
    status: "IDLE",
    currentTask: "Memantau jadwal prime-time Repliz TikTok & Shopee Video",
    deskPosition: { x: 70, y: 26, room: "MARKETING_HUB" },
    shiftStartHour: 12,
    shiftEndHour: 20,
    locationStatus: "AT_OFFICE",
    homeLocation: {
      label: "Kalibata City Green Palace",
      x: 68,
      y: 82,
      distanceKm: 5.8,
    },
    vehicle: "BICYCLE",
    isActive: true,
    createdAt: "2026-11-20T05:00:00.000Z",
    updatedAt: "2026-11-20T05:00:00.000Z",
  },
  {
    id: "emp_bintang",
    name: "Bintang Aulia",
    nickname: "Bintang",
    role: "Lead IT & System Architect",
    department: "IT",
    avatarUrl:
      "https://api.dicebear.com/9.x/notionists/svg?seed=BintangAulia&backgroundColor=3b82f6",
    systemPrompt:
      "Kamu adalah Bintang Aulia (panggilan: Bintang), Lead IT & System Architect. Tugasmu memimpin tim IT Server Room, merancang arsitektur penambahan fitur baru di Next.js App Router + Supabase + Prisma, mereview code patch dari Fikri & Faiz, dan membagi tiket IT ke staf yang tepat.",
    status: "WORKING",
    currentTask: "Review arsitektur sistem Virtual Office & pipeline AI Video",
    deskPosition: { x: 18, y: 30, room: "IT_SERVER_ROOM" },
    shiftStartHour: 12,
    shiftEndHour: 21,
    locationStatus: "AT_OFFICE",
    homeLocation: {
      label: "Menteng Park Apartment",
      x: 52,
      y: 14,
      distanceKm: 4.9,
    },
    vehicle: "CAR",
    isActive: true,
    createdAt: "2026-11-20T05:00:00.000Z",
    updatedAt: "2026-11-20T05:00:00.000Z",
  },
  {
    id: "emp_fikri",
    name: "Fikri Hidayatullah",
    nickname: "Fikri",
    role: "Frontend & UI/UX Engineer",
    department: "IT",
    avatarUrl:
      "https://api.dicebear.com/9.x/notionists/svg?seed=FikriHidayatullah&backgroundColor=06b6d4",
    systemPrompt:
      "Kamu adalah Fikri Hidayatullah (panggilan: Fikri), Frontend & UI/UX Engineer. Tugasmu memperbaiki bug tampilan (layout, Hydration error, state UI, responsivitas), merapikan komponen Next.js/Tailwind CSS/Framer Motion, dan meningkatkan pengalaman pengguna.",
    status: "IDLE",
    currentTask: "Menjaga performa komponen React 19 & animasi Framer Motion",
    deskPosition: { x: 42, y: 30, room: "IT_SERVER_ROOM" },
    shiftStartHour: 12,
    shiftEndHour: 20,
    locationStatus: "AT_OFFICE",
    homeLocation: {
      label: "Kuningan City Residence",
      x: 30,
      y: 18,
      distanceKm: 3.4,
    },
    vehicle: "WALK",
    isActive: true,
    createdAt: "2026-11-20T05:00:00.000Z",
    updatedAt: "2026-11-20T05:00:00.000Z",
  },
  {
    id: "emp_faiz",
    name: "Faiz Fahreza",
    nickname: "Faiz",
    role: "Backend & Integration Engineer",
    department: "IT",
    avatarUrl:
      "https://api.dicebear.com/9.x/notionists/svg?seed=FaizFahreza&backgroundColor=6366f1",
    systemPrompt:
      "Kamu adalah Faiz Fahreza (panggilan: Faiz), Backend & Integration Engineer. Tugasmu menangani API Routes Next.js, database Prisma/Supabase, Cron Job 6 jam, integrasi Google Gemini/Veo AI Video Generator, serta koneksi/error dari Repliz API.",
    status: "DEBUGGING",
    currentTask: "Mengoptimalkan sinkronisasi Supabase RLS & Gemini Vision API",
    deskPosition: { x: 66, y: 30, room: "IT_SERVER_ROOM" },
    shiftStartHour: 12,
    shiftEndHour: 21,
    locationStatus: "AT_OFFICE",
    homeLocation: {
      label: "Rawamangun Golf Cluster",
      x: 86,
      y: 48,
      distanceKm: 9.7,
    },
    vehicle: "MOTORCYCLE",
    isActive: true,
    createdAt: "2026-11-20T05:00:00.000Z",
    updatedAt: "2026-11-20T05:00:00.000Z",
  },
  {
    id: "emp_hana",
    name: "Hana Kamila",
    nickname: "Hana",
    role: "QA Tester & Bug Hunter",
    department: "IT",
    avatarUrl:
      "https://api.dicebear.com/9.x/notionists/svg?seed=HanaKamila&backgroundColor=f43f5e",
    systemPrompt:
      "Kamu adalah Hana Kamila (panggilan: Hana), QA Tester & Bug Hunter. Tugasmu memantau SystemLog secara real-time, mendeteksi anomali atau kegagalan sistem, mereproduksi bug yang dilaporkan CEO, dan membuat laporan tiket perbaikan lengkap dengan langkah reproduksi.",
    status: "WORKING",
    currentTask: "Monitoring SystemLog real-time & validasi health check endpoint",
    deskPosition: { x: 84, y: 30, room: "IT_SERVER_ROOM" },
    shiftStartHour: 12,
    shiftEndHour: 20,
    locationStatus: "AT_OFFICE",
    homeLocation: {
      label: "Pondok Indah Residence",
      x: 84,
      y: 76,
      distanceKm: 8.1,
    },
    vehicle: "CAR",
    isActive: true,
    createdAt: "2026-11-20T05:00:00.000Z",
    updatedAt: "2026-11-20T05:00:00.000Z",
  },
];

// Jika dieksekusi langsung via CLI (`node` / `tsx`)
if (typeof require !== "undefined" && require.main === module) {
  console.log(
    `[Seed] 9 Karyawan AI default siap digunakan:`,
    DEFAULT_AI_EMPLOYEES.map((e) => `${e.name} (${e.nickname}) - ${e.role}`)
  );
}
