import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  readLocalStore,
  writeLocalStore,
  DirectChatMessageRecord,
} from "@/lib/prisma";
import { generateDirectEmployeeReply } from "@/lib/services/ai-orchestrator";
import { logEmployeeActivity } from "@/lib/activity-logger";

const SendDirectChatSchema = z.object({
  employeeId: z.string(),
  content: z.string().min(1, "Pesan tidak boleh kosong"),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId");
    const store = readLocalStore();
    const allChats = store.directChats || [];

    const filtered = employeeId
      ? allChats.filter((c) => c.employeeId === employeeId)
      : allChats;

    return NextResponse.json({ messages: filtered });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memuat percakapan 1-on-1",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SendDirectChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Pesan tidak valid" },
        { status: 400 }
      );
    }

    const { employeeId, content } = parsed.data;
    const store = readLocalStore();
    const employee = (store.aiEmployees || []).find((e) => e.id === employeeId);
    if (!employee) {
      return NextResponse.json(
        { error: "Karyawan AI tidak ditemukan" },
        { status: 404 }
      );
    }

    const existingChats = (store.directChats || []).filter(
      (c) => c.employeeId === employeeId
    );

    const ceoMsg: DirectChatMessageRecord = {
      id: `dchat_${Date.now()}_ceo`,
      employeeId,
      senderType: "CEO",
      content,
      createdAt: new Date().toISOString(),
    };

    const replyText = await generateDirectEmployeeReply({
      employee,
      ceoMessage: content,
      recentHistory: existingChats,
    });

    const aiMsg: DirectChatMessageRecord = {
      id: `dchat_${Date.now() + 1}_ai`,
      employeeId,
      senderType: "AI_EMPLOYEE",
      content: replyText,
      createdAt: new Date(Date.now() + 200).toISOString(),
    };

    store.directChats = [...(store.directChats || []), ceoMsg, aiMsg];
    writeLocalStore(store);

    logEmployeeActivity({
      employeeId: employee.id,
      actionType: "MEETING_NOTE",
      title: `Diskusi 1-on-1 dengan CEO: "${content.slice(0, 42)}"`,
      description: `${employee.name} (${employee.nickname}) merespons arahan langsung CEO: "${replyText.slice(
        0,
        140
      )}..."`,
      status: "COMPLETED",
      relatedEntityId: "/office",
      updateCurrentTask: `Menindaklanjuti arahan CEO: ${content.slice(0, 48)}`,
    });

    return NextResponse.json({
      ceoMessage: ceoMsg,
      aiMessage: aiMsg,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim pesan ke karyawan AI",
      },
      { status: 500 }
    );
  }
}
