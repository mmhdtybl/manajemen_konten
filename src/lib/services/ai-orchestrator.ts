import {
  AiEmployeeRecord,
  MeetingMessageRecord,
} from "@/lib/prisma";
import { resolveConfiguredGeminiKey } from "@/lib/ai-video";

const GEMINI_TEXT_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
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
          signal: AbortSignal.timeout(6000),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              ...(expectJson
                ? { responseMimeType: "application/json" }
                : {}),
              temperature: 0.8,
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
    .slice(-4)
    .map((m) => `${m.senderType === "CEO" ? "CEO" : employee.nickname}: ${m.content}`)
    .join("\n");

  const normalizedMessage = ceoMessage.toLowerCase().trim();
  const asksAboutWork =
    normalizedMessage.includes("apa yang kamu kerjakan") ||
    normalizedMessage.includes("lagi ngapain") ||
    normalizedMessage.includes("tugas kamu") ||
    normalizedMessage.includes("kerjaan kamu") ||
    normalizedMessage.includes("kamu ngapain");
  const isGreeting = /^(halo|hai|hi|hey|pagi|siang|sore|malam)\b/i.test(
    normalizedMessage
  );

  // Pertanyaan identitas/status dijawab deterministik agar model tidak
  // mengarahkannya ke template jawaban departemen.
  if (isGreeting) {
    return `Halo CEO 👋 Saya ${employee.nickname}. Lagi standby di ${employee.role}; mau bahas apa hari ini?`;
  }
  if (asksAboutWork) {
    return `Saya lagi ngerjain ${employee.currentTask || `urusan ${employee.role}`} nih. Fokus saya sekarang: ${employee.department === "MARKETING" ? "bikin performa konten dan distribusi makin optimal" : employee.department === "CONTENT" ? "ngejaga ide dan kualitas visual konten tetap kuat" : "memastikan sistem dan integrasi tetap stabil"}. Kalau ada prioritas baru, tinggal lempar aja bos.`;
  }

  const prompt = `${employee.systemPrompt}

Kamu sedang membalas pertanyaan CEO yang nyata, bukan membuat status update.
Status tugasmu saat ini: "${employee.currentTask || "Standby mendukung CEO"}".
Jam kerja shiftmu: ${employee.shiftStartHour}:00 - ${employee.shiftEndHour}:00 WIB.

Riwayat percakapan terakhir:
${historyBlock || "(Belum ada percakapan sebelumnya)"}

PERTANYAAN CEO — jawab ini secara spesifik:
"${ceoMessage}"

Aturan wajib:
1. Jawab inti pertanyaan di atas pada kalimat pertama. Jangan membuka dengan "siap", "noted", atau janji akan mengecek.
2. Sebut detail/kata kunci dari pertanyaan CEO supaya jelas kamu memahami konteksnya.
3. Berikan minimal satu jawaban konkret: rekomendasi, langkah, contoh, angka, draft, atau diagnosis sesuai bidangmu.
4. Kalau pertanyaannya tidak terkait bidangmu, bilang terus terang dan arahkan ke anggota tim yang tepat — jangan mengarang.
5. Jangan mengulang jawaban generik dari percakapan sebelumnya. Jangan berkata hanya "akan saya tindak lanjuti".
6. Gunakan bahasa Indonesia santai/gaul yang natural seperti chat WhatsApp, tetapi tetap jelas. Maksimal 4 kalimat.`;

  const geminiText = await callGeminiJsonOrText(prompt, false);
  if (geminiText) return geminiText;

  // Fallback tetap membaca intent pertanyaan, bukan memaksakan template departemen.
  const lowerMessage = ceoMessage.toLowerCase().trim();

  if (employee.id === "emp_bela") {
    if (lowerMessage.includes("hook") || lowerMessage.includes("caption")) {
      return `Untuk ${lowerMessage.includes("hook") ? "hook" : "caption"}-nya, pakai angle masalah sehari-hari: buka dengan "Ternyata selama ini kita salah pilih...", lanjutkan bukti produk di detik 3–10, lalu CTA "cek keranjang kuning". Ini lebih kuat daripada pembuka yang cuma menjelaskan fitur.`;
    }
    return `Dari brief "${ceoMessage.slice(0, 55)}", saya sarankan format video 9:16 single-take: hook 0–3 detik, demo produk 3–11 detik, dan CTA keranjang kuning di 12–15 detik. Kalau mau, saya bisa turunkan jadi prompt siap render.`;
  }
  if (employee.id === "emp_qowiy") {
    return `Untuk topik "${ceoMessage.slice(0, 55)}", angle yang paling aman dites dulu adalah problem-solution dengan hook pendek di 2 detik pertama. Kita ukur hold rate 3 detik dan klik keranjang; kalau dua metrik ini naik, baru scale ke variasi audio/tren.`;
  }
  if (employee.id === "emp_apta") {
    return `Secara visual untuk "${ceoMessage.slice(0, 55)}", saya akan pakai lighting natural dari samping, background bersih, dan framing full-body 9:16. Hindari terlalu banyak objek di frame supaya produk tetap jadi fokus.`;
  }
  if (employee.id === "emp_angga") {
    return `Untuk distribusi "${ceoMessage.slice(0, 55)}", saya sarankan tes slot 18.00–20.00 WIB dulu, lalu bandingkan view-through rate dan klik keranjang antar-channel sebelum jadwal dipermanenkan.`;
  }
  if (employee.department === "IT") {
    return `Untuk isu "${ceoMessage.slice(0, 55)}", langkah pertama adalah reproduksi dengan input yang sama, cek log request/response, lalu pasang guard di titik yang gagal. Setelah itu baru patch dan regression test — jangan langsung merge tanpa bukti error-nya hilang.`;
  }
  return `Saya tangkap pertanyaannya soal "${ceoMessage.slice(0, 55)}". Rekomendasi saya: pecah jadi satu eksperimen kecil, tetapkan metrik suksesnya, lalu evaluasi hasil sebelum kita scale.`;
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

  const results = await Promise.all(
    responders.map(async (emp) => {
    const prompt = `${emp.systemPrompt}

Kamu sedang berada di AI Meeting Room bersama CEO dengan topik rapat: "${topic}".
CEO baru saja berkata: "${ceoMessage}"

Kembalikan JSON murni dengan format berikut:
{
  "reply": "Tanggapanmu sebagai ${emp.nickname} dengan gaya bahasa gaul/santai Indonesia (kayak chat WhatsApp), ringkas, solutif, 2-4 kalimat. Jangan formal.",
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
          ? `Oke siap! Buat "${ceoMessage.slice(0, 30)}", hook-nya harus bikin orang berhenti scroll — kamera statis full-body, lighting natural, CTA keranjang di detik 12. Mau saya buatin brief-nya?`
          : emp.department === "IT"
          ? `Noted! Dari sisi IT, "${ceoMessage.slice(0, 30)}" udah saya petain. Ada patch-nya, tinggal masuk ke tiket aja kalo mau langsung fix.`
          : `Siap bos! "${topic}" langsung saya gas. Nanti saya update progresnya.`);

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

      return {
        employee: emp,
        content: replyText,
        metadata,
      };
    })
  );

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

  const prompt = `Lo adalah Ibul, tangan kanan CEO. Rangkum rapat "${params.title}" (topik: "${params.topic}") jadi 3-4 action items yang santai tapi jelas, sebut siapa yang ngerjain:

Transkrip:
${transcript}

Balas cuma poin-poin action items (1. 2. 3.) dengan gaya gaul/santai, tanpa pembuka formal.`;

  const geminiSummary = await callGeminiJsonOrText(prompt, false);
  if (geminiSummary) return geminiSummary;

  return `1. [Ibul & Qowiy] Gas strategi "${params.topic}" — fokus konversi TikTok & Shopee.
2. [Bela & Apta] Prompt 9:16 + kurasi foto referensi, biar visual-nya clean.
3. [Angga, Bintang & Faiz] Jadwal Repliz + pipeline AI video harus stabil, jangan ada error.`;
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

  const prompt = `Lo adalah tim IT Nexora Studio (Hana QA, ${engineerName}, Bintang Lead). Analisis tiket ini dengan gaya santai tapi jelas:

Judul: "${params.title}"
Kategori: ${params.category}
Deskripsi: "${params.description}"
Stack: "${params.stackTrace || "N/A"}"

Balas JSON:
{
  "aiDiagnosis": "1) Temuan Hana (QA) — singkat & santai. 2) Analisis ${engineerName} — akar masalahnya apa (2 kalimat gaul).",
  "suggestedPatch": "Kode TypeScript/Next.js fix (5-12 baris)",
  "reviewNote": "Catatan Bintang — 1 kalimat santai soal keamanan/arsitektur"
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
            "Reviewed by Bintang: patch aman, tipe aman, siap deploy.",
        };
      }
    } catch {
      // Fallback di bawah
    }
  }

  return {
    assignedToId,
    aiDiagnosis: `[Hana] Ketemu isu "${params.title}" di pipeline ${params.category}. [${engineerName}] Akar masalahnya di handling state/response — sudah disiapin guard fallback.`,
    suggestedPatch: `// Patch ${engineerName}
export async function safeExecuteHandler<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try { return await fn(); }
  catch (err) { console.warn("[IT-Desk]", err); return fallback; }
}`,
    reviewNote:
      "Bintang: patch aman, nggak ada regresi, siap deploy.",
  };
}
