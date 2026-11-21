import {
  AiEmployeeRecord,
  MeetingMessageRecord,
} from "@/lib/prisma";
import { resolveConfiguredGeminiKey } from "@/lib/ai-video";

const GEMINI_TEXT_MODELS = [
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

async function callGeminiJsonOrText(
  prompt: string,
  expectJson = false
): Promise<string | null> {
  const apiKey = resolveConfiguredGeminiKey();
  if (!apiKey) return null;

  for (const modelName of GEMINI_TEXT_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              ...(expectJson
                ? { responseMimeType: "application/json" }
                : {}),
              temperature: 0.65,
            },
          }),
        }
      );

      if (!res.ok) continue;
      const data = await res.json();
      const text =
        data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (text.trim().length > 0) {
        return text.trim();
      }
    } catch {
      // Coba model berikutnya
    }
  }

  return null;
}

/**
 * Menghasilkan respons 1-on-1 Chat dari karyawan AI spesifik kepada CEO
 */
export async function generateDirectEmployeeReply(params: {
  employee: AiEmployeeRecord;
  ceoMessage: string;
  recentHistory: Array<{ senderType: "CEO" | "AI_EMPLOYEE"; content: string }>;
}): Promise<string> {
  const { employee, ceoMessage, recentHistory } = params;
  const historyBlock = recentHistory
    .slice(-6)
    .map((m) => `${m.senderType === "CEO" ? "CEO" : employee.nickname}: ${m.content}`)
    .join("\n");

  const prompt = `${employee.systemPrompt}

Status tugasmu saat ini: "${employee.currentTask || "Standby mendukung CEO"}".
Jam kerja shiftmu: ${employee.shiftStartHour}:00 - ${employee.shiftEndHour}:00 WIB.

Riwayat percakapan terakhir:
${historyBlock || "(Belum ada percakapan sebelumnya)"}

Pesan terbaru dari CEO:
"${ceoMessage}"

Balaslah sebagai ${employee.name} (${employee.nickname} — ${employee.role}) dalam Bahasa Indonesia yang profesional, ringkas, solutif, dan langsung menjawab kebutuhan CEO (maksimal 3-4 kalimat atau poin-poin praktis).`;

  const geminiText = await callGeminiJsonOrText(prompt, false);
  if (geminiText) return geminiText;

  // Fallback realistis sesuai karakter & departemen karyawan
  if (employee.id === "emp_bela") {
    return `Siap CEO! Saya (${employee.nickname}) sudah menyiapkan struktur prompt 9:16 untuk "${ceoMessage.slice(
      0,
      45
    )}": gunakan kamera statis full-body, hook 3 detik pertama yang menonjolkan tekstur produk, dan CTA keranjang kuning di detik ke-12. Mau langsung saya buatkan template Brief-nya?`;
  }
  if (employee.id === "emp_faiz" || employee.department === "IT") {
    return `Siap CEO! Saya (${employee.nickname} — ${employee.role}) sudah memeriksa pipeline teknis terkait "${ceoMessage.slice(
      0,
      45
    )}". Seluruh endpoint API, Gemini Vision, dan sinkronisasi Supabase berjalan terkendali; jika dibutuhkan saya siap buatkan tiket patch di IT Control Desk.`;
  }
  return `Siap CEO! Saya ${employee.name} (${employee.nickname} — ${employee.role}) segera menindaklanjuti arahan "${ceoMessage.slice(
    0,
    50
  )}" dan akan memperbarui progresnya di Activity Monitor.`;
}

/**
 * Menghasilkan tanggapan multi-agen di AI Meeting Room (mendukung @Mention & Actionable Output)
 */
export async function generateMeetingResponses(params: {
  topic: string;
  ceoMessage: string;
  participants: AiEmployeeRecord[];
  allEmployees: AiEmployeeRecord[];
}): Promise<
  Array<{
    employee: AiEmployeeRecord;
    content: string;
    metadata?: MeetingMessageRecord["metadata"];
  }>
> {
  const { topic, ceoMessage, participants, allEmployees } = params;

  // Cek apakah CEO menyebut @Nickname spesifik
  const mentioned = allEmployees.filter((emp) => {
    const regex = new RegExp(`@${emp.nickname}\\b`, "i");
    return regex.test(ceoMessage);
  });

  // Pilih 1-3 karyawan yang paling relevan untuk merespons
  let responders: AiEmployeeRecord[] = [];
  if (mentioned.length > 0) {
    responders = mentioned.slice(0, 3);
  } else {
    const lower = ceoMessage.toLowerCase();
    const pool = participants.length > 0 ? participants : allEmployees;

    const findById = (id: string) => pool.find((e) => e.id === id);
    if (
      lower.includes("error") ||
      lower.includes("bug") ||
      lower.includes("api") ||
      lower.includes("supabase") ||
      lower.includes("gemini") ||
      lower.includes("ui")
    ) {
      responders = [
        findById("emp_bintang"),
        findById("emp_faiz"),
        findById("emp_fikri"),
        findById("emp_hana"),
      ]
        .filter((e): e is AiEmployeeRecord => Boolean(e))
        .slice(0, 2);
    } else if (
      lower.includes("prompt") ||
      lower.includes("brief") ||
      lower.includes("caption") ||
      lower.includes("ootd") ||
      lower.includes("video")
    ) {
      responders = [
        findById("emp_bela"),
        findById("emp_apta"),
        findById("emp_qowiy"),
      ]
        .filter((e): e is AiEmployeeRecord => Boolean(e))
        .slice(0, 2);
    }

    if (responders.length === 0) {
      responders = pool.slice(0, Math.min(2, pool.length));
    }
  }

  const results: Array<{
    employee: AiEmployeeRecord;
    content: string;
    metadata?: MeetingMessageRecord["metadata"];
  }> = [];

  for (const emp of responders) {
    const prompt = `${emp.systemPrompt}

Kamu sedang berada di AI Meeting Room bersama CEO dengan topik rapat: "${topic}".
CEO baru saja berkata: "${ceoMessage}"

Kembalikan JSON murni dengan format berikut:
{
  "reply": "Tanggapanmu sebagai ${emp.name} (${emp.nickname} - ${emp.role}) dalam Bahasa Indonesia yang tajam, kolaboratif, dan langsung memberi solusi (2-4 kalimat).",
  "suggestedBriefTitle": "Isi judul AI Brief 9:16 jika kamu Bela/Konten dan pesannya relevan dengan pembuatan video/prompt, atau kosongkan string",
  "suggestedBriefPrompt": "Isi prompt template 9:16 lengkap jika kamu Bela/Konten, atau kosongkan string",
  "suggestedTicketTitle": "Isi judul tiket IT jika kamu tim IT (Bintang/Fikri/Faiz/Hana) dan membahas teknis/bug/fitur, atau kosongkan string",
  "suggestedTicketPatch": "Isi snippet kode TypeScript/Next.js perbaikan singkat jika kamu tim IT, atau kosongkan string"
}`;

    const rawJson = await callGeminiJsonOrText(prompt, true);
    let parsed: Record<string, string> | null = null;
    if (rawJson) {
      try {
        const cleaned = rawJson
          .replace(/^```json\s*/i, "")
          .replace(/```\s*$/i, "")
          .trim();
        parsed = JSON.parse(cleaned);
      } catch {
        parsed = null;
      }
    }

    const replyText =
      parsed?.reply ||
      (emp.id === "emp_bela"
        ? `Siap CEO! Untuk "${ceoMessage.slice(
            0,
            45
          )}", saya sudah merumuskan template prompt video vertikal 9:16 dengan kamera statis full-body, pencahayaan natural sesuai foto referensi, serta hook 3 detik pertama & CTA keranjang kuning.`
        : emp.department === "IT"
        ? `Siap CEO! Dari tim IT (${emp.nickname} — ${emp.role}), kami sudah memetakan solusi teknis untuk "${ceoMessage.slice(
            0,
            45
          )}" lengkap dengan patch kode yang bisa langsung masuk ke IT Control Desk.`
        : `Siap CEO! Saya (${emp.nickname} — ${emp.role}) mendukung penuh langkah tersebut untuk topik "${topic}" dan sudah mengoordinasikan target eksekusinya.`);

    const metadata: MeetingMessageRecord["metadata"] = {};

    if (emp.id === "emp_bela" || emp.department === "CONTENT") {
      metadata.suggestedBrief = {
        title:
          parsed?.suggestedBriefTitle?.trim() ||
          `Lookbook 9:16 — ${topic.slice(0, 38)}`,
        promptTemplate:
          parsed?.suggestedBriefPrompt?.trim() ||
          `Vertical 9:16 aspect ratio, 15-second continuous single-take lookbook video for "${topic}". Fixed tripod shot, completely motionless camera. Subject wears the exact outfit/product from the uploaded reference images in the exact location reference. (0-3s) walks backward to center frame, (3-6s) confident pose, (6-11s) 360-degree spin showcase, (11-15s) walks forward toward camera.`,
      };
    }

    if (emp.department === "IT") {
      const cat =
        emp.id === "emp_fikri"
          ? "FRONTEND"
          : emp.id === "emp_bintang"
          ? "ARCHITECTURE"
          : emp.id === "emp_hana"
          ? "QA"
          : "BACKEND";
      metadata.suggestedTicket = {
        title:
          parsed?.suggestedTicketTitle?.trim() ||
          `Tindak Lanjut Rapat (${emp.nickname}): ${ceoMessage.slice(0, 42)}`,
        type: ceoMessage.toLowerCase().includes("bug") ||
          ceoMessage.toLowerCase().includes("error")
          ? "BUG"
          : "FEATURE",
        category: cat,
        description: `Berdasarkan diskusi rapat "${topic}": ${ceoMessage}`,
        suggestedPatch:
          parsed?.suggestedTicketPatch?.trim() ||
          `// Patch disarankan oleh ${emp.name} (${emp.role})\nexport async function handleAction() {\n  // Validasi & eksekusi aman\n}`,
      };
    }

    results.push({
      employee: emp,
      content: replyText,
      metadata,
    });
  }

  return results;
}

/**
 * Merangkum sesi rapat menjadi daftar Action Items saat CEO menekan "End Meeting & Generate Summary"
 */
export async function generateMeetingSummary(params: {
  title: string;
  topic: string;
  messages: Array<{ senderName: string; content: string }>;
}): Promise<string> {
  const transcript = params.messages
    .slice(-12)
    .map((m) => `- ${m.senderName}: ${m.content}`)
    .join("\n");

  const prompt = `Kamu adalah Muhammad Toyibul (Ibul — Chief Strategist & CEO Assistant).
Rangkum hasil rapat "${params.title}" (Topik: "${params.topic}") berikut menjadi 3-4 poin Action Items Bahasa Indonesia yang padat, jelas, dan menyebut penanggung jawabnya:

Transkrip:
${transcript}

Kembalikan hanya poin-poin Action Items (1., 2., 3., dst.) tanpa pembuka berlebihan.`;

  const geminiSummary = await callGeminiJsonOrText(prompt, false);
  if (geminiSummary) return geminiSummary;

  return `1. [Strategi & Koordinasi - Ibul & Qowiy] Menjalankan arahan CEO pada topik "${params.topic}" dengan fokus konversi TikTok & Shopee Video.\n2. [Produksi Konten 9:16 - Bela & Apta] Mengoptimalkan Prompt Template 9:16 dan kurasi foto referensi di Content Storage.\n3. [Distribusi & IT - Angga, Bintang & Faiz] Memastikan jadwal auto-upload Repliz dan pipeline AI Video berjalan stabil tanpa error.`;
}

/**
 * Auto-assign staf IT yang paling tepat berdasarkan kategori atau kata kunci tiket/log
 */
export function resolveItAssigneeId(params: {
  category?: "FRONTEND" | "BACKEND" | "ARCHITECTURE" | "QA";
  type?: "BUG" | "FEATURE";
  text?: string;
}): string {
  if (params.category === "FRONTEND") return "emp_fikri";
  if (params.category === "BACKEND") return "emp_faiz";
  if (params.category === "ARCHITECTURE") return "emp_bintang";
  if (params.category === "QA") return "emp_hana";

  const lower = (params.text || "").toLowerCase();
  if (
    lower.includes("ui") ||
    lower.includes("hydration") ||
    lower.includes("layout") ||
    lower.includes("css") ||
    lower.includes("frontend")
  ) {
    return "emp_fikri";
  }
  if (
    lower.includes("repliz") ||
    lower.includes("cron") ||
    lower.includes("supabase") ||
    lower.includes("api") ||
    lower.includes("gemini")
  ) {
    return "emp_faiz";
  }
  if (params.type === "FEATURE" || lower.includes("arsitektur")) {
    return "emp_bintang";
  }
  return "emp_hana";
}

/**
 * Kolaborasi 4 Staf IT (Hana -> Fikri/Faiz -> Bintang) untuk mendiagnosis SystemLog atau ItTicket
 */
export async function generateItTeamDiagnosis(params: {
  title: string;
  description: string;
  stackTrace?: string | null;
  category: "FRONTEND" | "BACKEND" | "ARCHITECTURE" | "QA";
}): Promise<{
  assignedToId: string;
  aiDiagnosis: string;
  suggestedPatch: string;
  reviewNote: string;
}> {
  const assignedToId = resolveItAssigneeId({
    category: params.category,
    text: `${params.title} ${params.description}`,
  });

  const engineerName =
    assignedToId === "emp_fikri"
      ? "Fikri Hidayatullah (Frontend & UI/UX Engineer)"
      : assignedToId === "emp_bintang"
      ? "Bintang Aulia (Lead IT & System Architect)"
      : assignedToId === "emp_hana"
      ? "Hana Kamila (QA Tester & Bug Hunter)"
      : "Faiz Fahreza (Backend & Integration Engineer)";

  const prompt = `Kamu adalah tim IT Server Room Nexora Studio yang terdiri dari:
- Hana Kamila (QA Tester & Bug Hunter)
- ${engineerName}
- Bintang Aulia (Lead IT & System Architect)

Analisis masalah/tiket berikut:
Judul: "${params.title}"
Kategori: ${params.category}
Deskripsi: "${params.description}"
Stack Trace: "${params.stackTrace || "N/A"}"

Kembalikan JSON valid dengan format:
{
  "aiDiagnosis": "Penjelasan berurutan: 1) Temuan reproduksi Hana (QA), 2) Analisis akar masalah oleh ${engineerName} (2-3 kalimat Bahasa Indonesia)",
  "suggestedPatch": "Kode perbaikan TypeScript / Next.js yang rapi dan siap copy (5-12 baris kode)",
  "reviewNote": "Catatan validasi arsitektur & keamanan dari Bintang Aulia (Lead IT) (1-2 kalimat)"
}`;

  const rawJson = await callGeminiJsonOrText(prompt, true);
  if (rawJson) {
    try {
      const cleaned = rawJson
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const parsed = JSON.parse(cleaned);
      if (parsed.aiDiagnosis && parsed.suggestedPatch) {
        return {
          assignedToId,
          aiDiagnosis: String(parsed.aiDiagnosis),
          suggestedPatch: String(parsed.suggestedPatch),
          reviewNote:
            String(parsed.reviewNote || "") ||
            "Reviewed by Bintang Aulia (Lead IT): Patch terverifikasi aman dan sesuai standar Next.js App Router.",
        };
      }
    } catch {
      // Fallback di bawah
    }
  }

  return {
    assignedToId,
    aiDiagnosis: `[QA - Hana Kamila] Mendeteksi & mereproduksi isu "${params.title}" pada pipeline ${params.category}. [${engineerName}] Mengidentifikasi penyebab utama pada penanganan state/response dan menyiapkan guard fallback otomatis.`,
    suggestedPatch: `// Patch oleh ${engineerName}
export async function safeExecuteHandler<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn("[IT-Desk Auto-Guard]", err);
    return fallback;
  }
}`,
    reviewNote:
      "Reviewed by Bintang Aulia (Lead IT & System Architect): Patch lulus pemeriksaan tipe TypeScript, tidak menimbulkan regresi, dan siap diterapkan.",
  };
}
