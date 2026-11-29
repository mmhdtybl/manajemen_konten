import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readLocalStore, writeLocalStore } from "@/lib/prisma";
import {
  computeEmployeeShiftState,
  getCurrentWibTime,
  HQ_MAP_COORD,
} from "@/lib/shift-manager";
import { logEmployeeActivity } from "@/lib/activity-logger";

const UpdateEmployeeSchema = z.object({
  id: z.string(),
  name: z.string().min(2).optional(),
  nickname: z.string().min(2).optional(),
  role: z.string().min(2).optional(),
  avatarUrl: z.string().optional(),
  systemPrompt: z.string().min(5).optional(),
  currentTask: z.string().nullable().optional(),
  shiftStartHour: z.number().int().min(0).max(23).optional(),
  shiftEndHour: z.number().int().min(1).max(23).optional(),
  vehicle: z.enum(["MOTORCYCLE", "CAR", "BICYCLE", "WALK"]).optional(),
  homeLocation: z
    .object({
      label: z.string(),
      x: z.number(),
      y: z.number(),
      distanceKm: z.number(),
    })
    .optional(),
  overtimeActive: z.boolean().optional(),
  toggleOvertimeAll: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const simHourParam = searchParams.get("simHour");
    const simMinuteParam = searchParams.get("simMinute");

    const overrideTime =
      simHourParam !== null
        ? {
            hour: Math.max(0, Math.min(23, Number(simHourParam) || 0)),
            minute: Math.max(0, Math.min(59, Number(simMinuteParam) || 0)),
          }
        : null;

    const store = readLocalStore();
    // Satu profil lama yang rusak tidak boleh membuat seluruh peta kosong.
    const employees = (store.aiEmployees || []).flatMap((emp) => {
      try {
        const shift = computeEmployeeShiftState(emp, overrideTime);
        return [{
          ...emp,
          locationStatus: shift.locationStatus,
          shift,
        }];
      } catch (error) {
        console.error(`[office/status] profil ${emp.nickname} dilewati`, error);
        return [];
      }
    });

    const recentActivities = (store.employeeActivities || [])
      .slice(0, 8)
      .map((act) => {
        const emp = employees.find((e) => e.id === act.employeeId);
        return {
          ...act,
          employee: emp
            ? {
                id: emp.id,
                name: emp.name,
                nickname: emp.nickname,
                role: emp.role,
                department: emp.department,
                avatarUrl: emp.avatarUrl,
              }
            : null,
        };
      });

    const liveWib = getCurrentWibTime();

    return NextResponse.json({
      hq: HQ_MAP_COORD,
      liveWib,
      simulatedTime: overrideTime,
      employees,
      recentActivities,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memuat status Virtual Office",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = UpdateEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const store = readLocalStore();
    const employees = store.aiEmployees || [];

    // Jika CEO menekan tombol "Panggil Lembur Semua Tim"
    if (data.id === "ALL" && data.toggleOvertimeAll !== undefined) {
      store.aiEmployees = employees.map((emp) => ({
        ...emp,
        overtimeActive: data.toggleOvertimeAll,
        status: data.toggleOvertimeAll ? "WORKING" : emp.status,
        updatedAt: new Date().toISOString(),
      }));
      writeLocalStore(store);

      logEmployeeActivity({
        employeeId: "emp_ibul",
        actionType: data.toggleOvertimeAll ? "CLOCK_IN" : "CLOCK_OUT",
        title: data.toggleOvertimeAll
          ? "CEO Mengaktifkan Mode Lembur (WFH/Overtime) Seluruh Tim"
          : "Mode Lembur Selesai — Kembali ke Jadwal Shift Normal",
        description: data.toggleOvertimeAll
          ? "Ibul mengaktifkan koneksi lembur WFH untuk seluruh 9 karyawan AI agar siap merespons CEO di luar jam kerja."
          : "Seluruh tim kembali mengikuti jadwal shift reguler 12:00 - 20:00/21:00 WIB.",
        status: "COMPLETED",
        relatedEntityId: "/office",
      });

      return NextResponse.json({
        ok: true,
        overtimeActive: data.toggleOvertimeAll,
        employees: store.aiEmployees,
      });
    }

    const idx = employees.findIndex((e) => e.id === data.id);
    if (idx === -1) {
      return NextResponse.json(
        { error: "Karyawan AI tidak ditemukan" },
        { status: 404 }
      );
    }

    const current = employees[idx];
    const updated = {
      ...current,
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.nickname !== undefined ? { nickname: data.nickname } : {}),
      ...(data.role !== undefined ? { role: data.role } : {}),
      ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
      ...(data.systemPrompt !== undefined
        ? { systemPrompt: data.systemPrompt }
        : {}),
      ...(data.currentTask !== undefined
        ? { currentTask: data.currentTask }
        : {}),
      ...(data.shiftStartHour !== undefined
        ? { shiftStartHour: data.shiftStartHour }
        : {}),
      ...(data.shiftEndHour !== undefined
        ? { shiftEndHour: data.shiftEndHour }
        : {}),
      ...(data.vehicle !== undefined ? { vehicle: data.vehicle } : {}),
      ...(data.homeLocation !== undefined
        ? { homeLocation: data.homeLocation }
        : {}),
      ...(data.overtimeActive !== undefined
        ? { overtimeActive: data.overtimeActive }
        : {}),
      updatedAt: new Date().toISOString(),
    };

    employees[idx] = updated;
    store.aiEmployees = employees;
    writeLocalStore(store);

    if (data.overtimeActive !== undefined) {
      logEmployeeActivity({
        employeeId: updated.id,
        actionType: data.overtimeActive ? "CLOCK_IN" : "CLOCK_OUT",
        title: data.overtimeActive
          ? `${updated.nickname} Dipanggil Lembur (WFH) oleh CEO`
          : `${updated.nickname} Menyelesaikan Sesi Lembur`,
        description: data.overtimeActive
          ? `${updated.name} aktif merespons dari ${updated.homeLocation.label}.`
          : `${updated.name} kembali ke status shift reguler.`,
        status: "COMPLETED",
        relatedEntityId: "/office",
      });
    }

    return NextResponse.json({ employee: updated });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memperbarui profil karyawan AI",
      },
      { status: 500 }
    );
  }
}
