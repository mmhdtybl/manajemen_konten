import { AiEmployeeRecord } from "@/lib/prisma";

export const HQ_MAP_COORD = {
  label: "Nexora Studio HQ (Kota Magelang)",
  x: 52,
  y: 48,
};

export interface ComputedShiftState {
  wibHour: number;
  wibMinute: number;
  wibTimeFormatted: string;
  locationStatus:
    | "AT_HOME"
    | "COMMUTING_TO_OFFICE"
    | "AT_OFFICE"
    | "COMMUTING_HOME";
  effectiveStatus:
    | "IDLE"
    | "WORKING"
    | "DEBUGGING"
    | "IN_MEETING"
    | "OFF_DUTY";
  commuteProgress: number; // 0..100
  etaMinutes: number;
  currentMapPoint: { x: number; y: number };
  statusLabel: string;
  isOvertime: boolean;
}

/**
 * Mengambil jam dan menit saat ini dalam zona waktu WIB (Asia/Jakarta, UTC+7)
 */
export function getCurrentWibTime(referenceDate: Date = new Date()): {
  hour: number;
  minute: number;
  formatted: string;
} {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(referenceDate);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 14);
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    return {
      hour,
      minute,
      formatted: `${String(hour).padStart(2, "0")}:${String(minute).padStart(
        2,
        "0"
      )} WIB`,
    };
  } catch {
    const utcHours = referenceDate.getUTCHours();
    const hour = (utcHours + 7) % 24;
    const minute = referenceDate.getUTCMinutes();
    return {
      hour,
      minute,
      formatted: `${String(hour).padStart(2, "0")}:${String(minute).padStart(
        2,
        "0"
      )} WIB`,
    };
  }
}

/**
 * Menghitung lokasi, animasi rute pulang/berangkat, dan status shift karyawan AI
 * berdasarkan jam WIB (atau jam simulasi dari slider Time Simulator).
 *
 * Aturan Shift 8 Jam (WIB):
 * - 30 menit sebelum shiftStartHour (11:30 - 11:59): COMMUTING_TO_OFFICE (rumah -> HQ)
 * - shiftStartHour s/d shiftEndHour (12:00 - 20:00/21:00): AT_OFFICE (aktif di meja masing-masing)
 * - shiftEndHour s/d +30 menit (20:00/21:00 - 20:30/21:30): COMMUTING_HOME (HQ -> rumah)
 * - Di luar jam tersebut: AT_HOME (status OFF_DUTY, kecuali overtimeActive = true -> WFH)
 */
export function computeEmployeeShiftState(
  employee: AiEmployeeRecord,
  overrideTime?: { hour: number; minute: number } | null
): ComputedShiftState {
  const wib = overrideTime
    ? {
        hour: overrideTime.hour,
        minute: overrideTime.minute,
        formatted: `${String(overrideTime.hour).padStart(2, "0")}:${String(
          overrideTime.minute
        ).padStart(2, "0")} WIB`,
      }
    : getCurrentWibTime();

  const totalMinutes = wib.hour * 60 + wib.minute;
  const startMinutes = (employee.shiftStartHour || 12) * 60; // 12:00 = 720
  const commuteToOfficeStart = startMinutes - 30; // 11:30 = 690
  const endMinutes = (employee.shiftEndHour || 20) * 60; // 20:00 = 1200 atau 21:00 = 1260
  const commuteHomeEnd = endMinutes + 30; // 20:30 = 1230 atau 21:30 = 1290

  const homeX = employee.homeLocation?.x ?? 20;
  const homeY = employee.homeLocation?.y ?? 80;
  const hqX = HQ_MAP_COORD.x;
  const hqY = HQ_MAP_COORD.y;

  // Variasi kecepatan mikro berdasarkan ID karyawan agar posisi di peta tampak hidup & tidak bertumpuk
  const hashBias =
    ((employee.id.charCodeAt(employee.id.length - 1) || 5) % 7) * 0.025;

  if (
    totalMinutes >= commuteToOfficeStart &&
    totalMinutes < startMinutes
  ) {
    // Sedang berangkat dari rumah menuju kantor (11:30 - 11:59)
    const rawRatio =
      (totalMinutes - commuteToOfficeStart) /
      Math.max(1, startMinutes - commuteToOfficeStart);
    const ratio = Math.min(0.96, Math.max(0.08, rawRatio + hashBias));
    const progress = Math.round(ratio * 100);
    const eta = Math.max(1, Math.round((1 - ratio) * 30));

    return {
      wibHour: wib.hour,
      wibMinute: wib.minute,
      wibTimeFormatted: wib.formatted,
      locationStatus: "COMMUTING_TO_OFFICE",
      effectiveStatus: employee.overtimeActive ? "WORKING" : "IDLE",
      commuteProgress: progress,
      etaMinutes: eta,
      currentMapPoint: {
        x: Number((homeX + (hqX - homeX) * ratio).toFixed(2)),
        y: Number((homeY + (hqY - homeY) * ratio).toFixed(2)),
      },
      statusLabel: `${employee.nickname} sedang berangkat ke kantor — ${progress}% • Tiba ${eta} mnt lagi`,
      isOvertime: Boolean(employee.overtimeActive),
    };
  }

  if (totalMinutes >= startMinutes && totalMinutes < endMinutes) {
    // Jam kerja aktif di kantor (12:00 - 20:00 / 21:00)
    const activeStatus =
      employee.status === "OFF_DUTY" ? "WORKING" : employee.status;
    return {
      wibHour: wib.hour,
      wibMinute: wib.minute,
      wibTimeFormatted: wib.formatted,
      locationStatus: "AT_OFFICE",
      effectiveStatus: activeStatus,
      commuteProgress: 100,
      etaMinutes: 0,
      currentMapPoint: { x: hqX, y: hqY },
      statusLabel: `Di Kantor (${employee.deskPosition.room.replace(/_/g, " ")}) • Shift s/d ${String(
        employee.shiftEndHour
      ).padStart(2, "0")}:00 WIB`,
      isOvertime: Boolean(employee.overtimeActive),
    };
  }

  if (totalMinutes >= endMinutes && totalMinutes < commuteHomeEnd) {
    // Sedang perjalanan pulang dari kantor menuju rumah (20:00 - 20:30 atau 21:00 - 21:30)
    const rawRatio =
      (totalMinutes - endMinutes) / Math.max(1, commuteHomeEnd - endMinutes);
    const ratio = Math.min(0.95, Math.max(0.12, rawRatio + hashBias));
    const progress = Math.round(ratio * 100);
    const eta = Math.max(1, Math.round((1 - ratio) * 30));

    return {
      wibHour: wib.hour,
      wibMinute: wib.minute,
      wibTimeFormatted: wib.formatted,
      locationStatus: "COMMUTING_HOME",
      effectiveStatus: employee.overtimeActive ? "WORKING" : "OFF_DUTY",
      commuteProgress: progress,
      etaMinutes: eta,
      currentMapPoint: {
        x: Number((hqX + (homeX - hqX) * ratio).toFixed(2)),
        y: Number((hqY + (homeY - hqY) * ratio).toFixed(2)),
      },
      statusLabel: `${employee.nickname} sedang pulang — ${progress}% • Tiba ${eta} menit lagi`,
      isOvertime: Boolean(employee.overtimeActive),
    };
  }

  // Di luar jam kerja: berada di rumah
  return {
    wibHour: wib.hour,
    wibMinute: wib.minute,
    wibTimeFormatted: wib.formatted,
    locationStatus: "AT_HOME",
    effectiveStatus: employee.overtimeActive ? "WORKING" : "OFF_DUTY",
    commuteProgress: 100,
    etaMinutes: 0,
    currentMapPoint: { x: homeX, y: homeY },
    statusLabel: employee.overtimeActive
      ? `Lembur WFH dari ${employee.homeLocation.label}`
      : `Istirahat di Rumah (${employee.homeLocation.label})`,
    isOvertime: Boolean(employee.overtimeActive),
  };
}
