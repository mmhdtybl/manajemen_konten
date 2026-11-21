import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  readLocalStore,
  writeLocalStore,
  MeetingSessionRecord,
  MeetingMessageRecord,
} from "@/lib/prisma";
import {
  generateMeetingResponses,
  generateMeetingSummary,
} from "@/lib/services/ai-orchestrator";
import { logEmployeeActivity } from "@/lib/activity-logger";

const MeetingActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_SESSION"),
    title: z.string().min(3, "Judul rapat minimal 3 karakter"),
    topic: z.string().min(3, "Topik rapat minimal 3 karakter"),
    participantIds: z.array(z.string()).min(1, "Pilih minimal 1 peserta rapat"),
  }),
  z.object({
    action: z.literal("SEND_MESSAGE"),
    sessionId: z.string(),
    content: z.string().min(1, "Pesan tidak boleh kosong"),
  }),
  z.object({
    action: z.literal("END_MEETING"),
    sessionId: z.string(),
  }),
]);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId");
    const store = readLocalStore();
    const sessions = store.meetingSessions || [];
    const messages = store.meetingMessages || [];
    const employees = store.aiEmployees || [];

    const activeId = sessionId || sessions[0]?.id || null;
    const filteredMessages = activeId
      ? messages
          .filter((m) => m.sessionId === activeId)
          .map((m) => ({
            ...m,
            employee: m.employeeId
              ? employees.find((e) => e.id === m.employeeId) || null
              : null,
          }))
      : [];

    return NextResponse.json({
      sessions,
      activeSessionId: activeId,
      messages: filteredMessages,
      employees,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memuat ruang rapat AI",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = MeetingActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const store = readLocalStore();
    const employees = store.aiEmployees || [];

    if (data.action === "CREATE_SESSION") {
      const nowIso = new Date().toISOString();
      const newSession: MeetingSessionRecord = {
        id: `meet_${Date.now()}`,
        title: data.title,
        topic: data.topic,
        participantIds: data.participantIds,
        summary: null,
        createdAt: nowIso,
      };

      const leadEmp =
        employees.find(
          (e) =>
            data.participantIds.includes(e.id) &&
            (e.id === "emp_ibul" || e.id === "emp_bintang")
        ) ||
        employees.find((e) => data.participantIds.includes(e.id)) ||
        employees[0];

      const welcomeMsg: MeetingMessageRecord = {
        id: `mmsg_${Date.now()}_welcome`,
        sessionId: newSession.id,
        senderType: "AI_EMPLOYEE",
        employeeId: leadEmp?.id || "emp_ibul",
        content: `Selamat datang di Ruang Diskusi CEO untuk "${newSession.title}". Kami (${data.participantIds
          .map((id) => employees.find((e) => e.id === id)?.nickname)
          .filter(Boolean)
          .join(", ")}) siap membahas topik "${
          newSession.topic
        }". Silakan beri arahan atau gunakan @Panggilan untuk menunjuk anggota tim spesifik!`,
        createdAt: nowIso,
      };

      store.meetingSessions = [newSession, ...(store.meetingSessions || [])];
      store.meetingMessages = [...(store.meetingMessages || []), welcomeMsg];
      writeLocalStore(store);

      logEmployeeActivity({
        employeeId: leadEmp?.id || "emp_ibul",
        actionType: "MEETING_NOTE",
        title: `Membuka Sesi Rapat Baru: "${newSession.title}"`,
        description: `Rapat dimulai dengan ${data.participantIds.length} peserta membahas "${newSession.topic}".`,
        status: "COMPLETED",
        relatedEntityId: "/office/meeting",
      });

      return NextResponse.json({
        session: newSession,
        messages: [
          {
            ...welcomeMsg,
            employee: leadEmp || null,
          },
        ],
      });
    }

    if (data.action === "SEND_MESSAGE") {
      const session = (store.meetingSessions || []).find(
        (s) => s.id === data.sessionId
      );
      if (!session) {
        return NextResponse.json(
          { error: "Sesi rapat tidak ditemukan" },
          { status: 404 }
        );
      }

      const ceoMsg: MeetingMessageRecord = {
        id: `mmsg_${Date.now()}_ceo`,
        sessionId: session.id,
        senderType: "CEO",
        employeeId: null,
        content: data.content,
        createdAt: new Date().toISOString(),
      };

      const participants = employees.filter((e) =>
        session.participantIds.includes(e.id)
      );

      const aiResponses = await generateMeetingResponses({
        topic: session.topic,
        ceoMessage: data.content,
        participants,
        allEmployees: employees,
      });

      const createdAiMessages: Array<
        MeetingMessageRecord & { employee: typeof employees[0] }
      > = aiResponses.map((resp, idx) => ({
        id: `mmsg_${Date.now() + idx + 1}_${resp.employee.id}`,
        sessionId: session.id,
        senderType: "AI_EMPLOYEE",
        employeeId: resp.employee.id,
        content: resp.content,
        metadata: resp.metadata,
        createdAt: new Date(Date.now() + (idx + 1) * 150).toISOString(),
        employee: resp.employee,
      }));

      store.meetingMessages = [
        ...(store.meetingMessages || []),
        ceoMsg,
        ...createdAiMessages.map((m) => {
          const copy = { ...m };
          delete (copy as { employee?: unknown }).employee;
          return copy;
        }),
      ];
      writeLocalStore(store);

      for (const item of createdAiMessages) {
        logEmployeeActivity({
          employeeId: item.employee.id,
          actionType: "MEETING_NOTE",
          title: `Kontribusi Rapat "${session.title}"`,
          description: `${item.employee.nickname}: "${item.content.slice(
            0,
            130
          )}..."`,
          status: "COMPLETED",
          relatedEntityId: "/office/meeting",
          updateCurrentTask: `Rapat CEO: ${session.title}`,
        });
      }

      return NextResponse.json({
        ceoMessage: ceoMsg,
        aiMessages: createdAiMessages,
      });
    }

    if (data.action === "END_MEETING") {
      const sIdx = (store.meetingSessions || []).findIndex(
        (s) => s.id === data.sessionId
      );
      if (sIdx === -1) {
        return NextResponse.json(
          { error: "Sesi rapat tidak ditemukan" },
          { status: 404 }
        );
      }

      const session = store.meetingSessions![sIdx];
      const sessionMsgs = (store.meetingMessages || [])
        .filter((m) => m.sessionId === session.id)
        .map((m) => {
          const emp = m.employeeId
            ? employees.find((e) => e.id === m.employeeId)
            : null;
          return {
            senderName: emp ? `${emp.name} (${emp.nickname})` : "CEO",
            content: m.content,
          };
        });

      const summary = await generateMeetingSummary({
        title: session.title,
        topic: session.topic,
        messages: sessionMsgs,
      });

      store.meetingSessions![sIdx] = {
        ...session,
        summary,
      };
      writeLocalStore(store);

      logEmployeeActivity({
        employeeId: "emp_ibul",
        actionType: "MEETING_NOTE",
        title: `Notulen & Action Items Rapat "${session.title}"`,
        description: summary,
        status: "COMPLETED",
        relatedEntityId: "/office/meeting",
      });

      return NextResponse.json({
        session: store.meetingSessions![sIdx],
        summary,
      });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memproses diskusi rapat AI",
      },
      { status: 500 }
    );
  }
}
