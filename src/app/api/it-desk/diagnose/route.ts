import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  readLocalStore,
  writeLocalStore,
  ItTicketRecord,
} from "@/lib/prisma";
import { generateItTeamDiagnosis } from "@/lib/services/ai-orchestrator";
import { logEmployeeActivity } from "@/lib/activity-logger";
import { resolveConfiguredGeminiKey } from "@/lib/ai-video";

const ItDeskActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_TICKET"),
    title: z.string().min(3, "Judul tiket minimal 3 karakter"),
    type: z.enum(["BUG", "FEATURE"]).default("BUG"),
    category: z
      .enum(["FRONTEND", "BACKEND", "ARCHITECTURE", "QA"])
      .default("BACKEND"),
    description: z.string().min(5, "Deskripsi minimal 5 karakter"),
    suggestedPatch: z.string().optional(),
  }),
  z.object({
    action: z.literal("DIAGNOSE_LOG"),
    logId: z.string(),
  }),
  z.object({
    action: z.literal("DIAGNOSE_TICKET"),
    ticketId: z.string(),
  }),
  z.object({
    action: z.literal("UPDATE_TICKET_STATUS"),
    ticketId: z.string(),
    status: z.enum(["OPEN", "ANALYZING", "IN_REVIEW", "RESOLVED"]),
  }),
]);

export async function GET() {
  try {
    const store = readLocalStore();
    const itStaff = (store.aiEmployees || []).filter(
      (e) => e.department === "IT"
    );
    const allEmployees = store.aiEmployees || [];

    const tickets = (store.itTickets || []).map((t) => ({
      ...t,
      assignedTo: allEmployees.find((e) => e.id === t.assignedToId) || null,
    }));

    const systemLogs = store.systemLogs || [];
    const activeAccounts = (store.connectedAccounts || []).filter(
      (a) => a.isConnected
    );
    const activeBriefs = (store.briefTemplates || []).filter((b) => b.isActive);
    const lastRunBrief = activeBriefs
      .filter((b) => b.lastRunAt)
      .sort(
        (a, b) =>
          new Date(b.lastRunAt!).getTime() - new Date(a.lastRunAt!).getTime()
      )[0];

    const health = {
      database: {
        status: "HEALTHY",
        detail: process.env.NEXT_PUBLIC_SUPABASE_URL
          ? "Supabase PostgreSQL + Local Dual-Store Active"
          : "Local JSON Store Active",
      },
      storage: {
        status: "HEALTHY",
        detail: "Buckets: reference-images & content-videos (9:16 HD)",
      },
      repliz: {
        status: activeAccounts.length > 0 ? "CONNECTED" : "STANDBY",
        detail: `${activeAccounts.length} akun TikTok & Shopee terhubung`,
      },
      geminiAi: {
        status: resolveConfiguredGeminiKey() ? "CONNECTED" : "SIMULATION",
        detail: resolveConfiguredGeminiKey()
          ? "Gemini 2.5/3.6 Flash Vision + 9:16 Lookbook Engine"
          : "Built-in Motion Mode",
      },
      cron: {
        status: "ACTIVE",
        lastRunAt: lastRunBrief?.lastRunAt || new Date().toISOString(),
        activeBriefsCount: activeBriefs.length,
      },
    };

    return NextResponse.json({
      itStaff,
      tickets,
      systemLogs,
      health,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memuat data IT Control Desk",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ItDeskActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const store = readLocalStore();
    const employees = store.aiEmployees || [];

    if (data.action === "CREATE_TICKET") {
      const diag = await generateItTeamDiagnosis({
        title: data.title,
        description: data.description,
        category: data.category,
      });

      const newTicket: ItTicketRecord = {
        id: `ticket_${Date.now()}`,
        title: data.title,
        type: data.type,
        category: data.category,
        description: data.description,
        assignedToId: diag.assignedToId,
        aiDiagnosis: diag.aiDiagnosis,
        suggestedPatch: data.suggestedPatch || diag.suggestedPatch,
        reviewNote: diag.reviewNote,
        status: "IN_REVIEW",
        createdAt: new Date().toISOString(),
      };

      store.itTickets = [newTicket, ...(store.itTickets || [])];
      writeLocalStore(store);

      const assignee = employees.find((e) => e.id === diag.assignedToId);
      logEmployeeActivity({
        employeeId: diag.assignedToId,
        actionType: "BUG_DIAGNOSED",
        title: `Tiket IT Baru [${data.type}]: "${newTicket.title}"`,
        description: `${assignee?.name || "Staf IT"} mendiagnosis tiket & menyiapkan code patch (direview oleh Bintang Aulia).`,
        status: "COMPLETED",
        relatedEntityId: "/office/it-desk",
        updateCurrentTask: `Menangani tiket: ${newTicket.title}`,
      });

      return NextResponse.json(
        {
          ticket: {
            ...newTicket,
            assignedTo: assignee || null,
          },
        },
        { status: 201 }
      );
    }

    if (data.action === "DIAGNOSE_LOG") {
      const logIdx = (store.systemLogs || []).findIndex(
        (l) => l.id === data.logId
      );
      if (logIdx === -1) {
        return NextResponse.json(
          { error: "SystemLog tidak ditemukan" },
          { status: 404 }
        );
      }

      const logItem = store.systemLogs![logIdx];
      const category =
        logItem.source === "UI"
          ? "FRONTEND"
          : logItem.source === "CRON" ||
            logItem.source === "REPLIZ" ||
            logItem.source === "STORAGE" ||
            logItem.source === "API"
          ? "BACKEND"
          : "QA";

      const diag = await generateItTeamDiagnosis({
        title: `Diagnosa Log [${logItem.source}]: ${logItem.message.slice(
          0,
          55
        )}`,
        description: logItem.message,
        stackTrace: logItem.stackTrace,
        category,
      });

      const createdTicket: ItTicketRecord = {
        id: `ticket_${Date.now()}`,
        title: `[Auto-Diagnose ${logItem.source}] ${logItem.message.slice(
          0,
          58
        )}`,
        type: "BUG",
        category,
        description: `${logItem.message}\n\nStack Trace:\n${
          logItem.stackTrace || "N/A"
        }`,
        assignedToId: diag.assignedToId,
        aiDiagnosis: diag.aiDiagnosis,
        suggestedPatch: diag.suggestedPatch,
        reviewNote: diag.reviewNote,
        status: "IN_REVIEW",
        createdAt: new Date().toISOString(),
      };

      store.systemLogs![logIdx] = {
        ...logItem,
        isResolved: true,
      };
      store.itTickets = [createdTicket, ...(store.itTickets || [])];
      writeLocalStore(store);

      const assignee = employees.find((e) => e.id === diag.assignedToId);
      logEmployeeActivity({
        employeeId: "emp_hana",
        actionType: "BUG_DIAGNOSED",
        title: `Hana & ${assignee?.nickname || "Faiz"} Mendiagnosis Error Log ${
          logItem.source
        }`,
        description: diag.aiDiagnosis,
        status: "COMPLETED",
        relatedEntityId: "/office/it-desk",
      });

      return NextResponse.json({
        log: store.systemLogs![logIdx],
        ticket: {
          ...createdTicket,
          assignedTo: assignee || null,
        },
      });
    }

    if (data.action === "DIAGNOSE_TICKET") {
      const tIdx = (store.itTickets || []).findIndex(
        (t) => t.id === data.ticketId
      );
      if (tIdx === -1) {
        return NextResponse.json(
          { error: "Tiket IT tidak ditemukan" },
          { status: 404 }
        );
      }

      const current = store.itTickets![tIdx];
      const diag = await generateItTeamDiagnosis({
        title: current.title,
        description: current.description,
        category: current.category,
      });

      store.itTickets![tIdx] = {
        ...current,
        assignedToId: diag.assignedToId,
        aiDiagnosis: diag.aiDiagnosis,
        suggestedPatch: diag.suggestedPatch,
        reviewNote: diag.reviewNote,
        status: "IN_REVIEW",
      };
      writeLocalStore(store);

      const assignee = employees.find((e) => e.id === diag.assignedToId);
      return NextResponse.json({
        ticket: {
          ...store.itTickets![tIdx],
          assignedTo: assignee || null,
        },
      });
    }

    if (data.action === "UPDATE_TICKET_STATUS") {
      const tIdx = (store.itTickets || []).findIndex(
        (t) => t.id === data.ticketId
      );
      if (tIdx === -1) {
        return NextResponse.json(
          { error: "Tiket IT tidak ditemukan" },
          { status: 404 }
        );
      }

      store.itTickets![tIdx] = {
        ...store.itTickets![tIdx],
        status: data.status,
      };
      writeLocalStore(store);

      const updated = store.itTickets![tIdx];
      const assignee = employees.find((e) => e.id === updated.assignedToId);

      if (data.status === "RESOLVED") {
        logEmployeeActivity({
          employeeId: updated.assignedToId,
          actionType: "BUG_DIAGNOSED",
          title: `Tiket Selesai (RESOLVED): "${updated.title}"`,
          description: `${
            assignee?.name || "Tim IT"
          } menyelesaikan perbaikan tiket dan Bintang menutup status menjadi RESOLVED.`,
          status: "COMPLETED",
          relatedEntityId: "/office/it-desk",
        });
      }

      return NextResponse.json({
        ticket: {
          ...updated,
          assignedTo: assignee || null,
        },
      });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memproses permintaan IT Control Desk",
      },
      { status: 500 }
    );
  }
}
