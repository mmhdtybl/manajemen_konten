import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readLocalStore } from "@/lib/prisma";
import { logEmployeeActivity } from "@/lib/activity-logger";

const CreateActivitySchema = z.object({
  employeeId: z.string(),
  actionType: z.enum([
    "BRIEF_CREATED",
    "CONTENT_GENERATED",
    "VIDEO_SCHEDULED",
    "MEETING_NOTE",
    "BUG_DIAGNOSED",
    "SYSTEM_CHECK",
    "CLOCK_IN",
    "CLOCK_OUT",
  ]),
  title: z.string().min(2),
  description: z.string().min(2),
  status: z.enum(["IN_PROGRESS", "COMPLETED", "FAILED"]).optional(),
  relatedEntityId: z.string().nullable().optional(),
  durationMs: z.number().int().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId") || "ALL";
    const department = searchParams.get("department") || "ALL";
    const status = searchParams.get("status") || "ALL";
    const range = searchParams.get("range") || "ALL"; // TODAY | 7DAYS | ALL

    const store = readLocalStore();
    const employees = store.aiEmployees || [];
    const now = Date.now();

    const activities = (store.employeeActivities || [])
      .map((act) => {
        const emp = employees.find((e) => e.id === act.employeeId) || null;
        return {
          ...act,
          employee: emp,
        };
      })
      .filter((item) => {
        if (employeeId !== "ALL" && item.employeeId !== employeeId) {
          return false;
        }
        if (
          department !== "ALL" &&
          item.employee?.department !== department
        ) {
          return false;
        }
        if (status !== "ALL" && item.status !== status) {
          return false;
        }
        if (range === "TODAY") {
          const ageMs = now - new Date(item.createdAt).getTime();
          if (ageMs > 24 * 60 * 60 * 1000) return false;
        } else if (range === "7DAYS") {
          const ageMs = now - new Date(item.createdAt).getTime();
          if (ageMs > 7 * 24 * 60 * 60 * 1000) return false;
        }
        return true;
      });

    return NextResponse.json({
      activities,
      employees,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memuat log aktivitas karyawan AI",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = CreateActivitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const record = logEmployeeActivity(parsed.data);
    return NextResponse.json({ activity: record }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mencatat aktivitas karyawan AI",
      },
      { status: 500 }
    );
  }
}
