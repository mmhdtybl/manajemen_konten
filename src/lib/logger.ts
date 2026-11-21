import {
  readLocalStore,
  writeLocalStore,
  SystemLogRecord,
} from "@/lib/prisma";

export type LogLevel = "INFO" | "WARN" | "ERROR";
export type LogSource = "CRON" | "REPLIZ" | "STORAGE" | "UI" | "API";

/**
 * Mencatat event atau error sistem ke tabel SystemLog (terhubung ke IT Control Desk / Hana & Faiz).
 */
export function logSystemEvent(params: {
  level?: LogLevel;
  source: LogSource;
  message: string;
  stackTrace?: string | null;
  isResolved?: boolean;
}): SystemLogRecord {
  const store = readLocalStore();
  const entry: SystemLogRecord = {
    id: `syslog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    level: params.level || "INFO",
    source: params.source,
    message: params.message,
    stackTrace: params.stackTrace || null,
    isResolved: params.isResolved ?? params.level !== "ERROR",
    createdAt: new Date().toISOString(),
  };

  store.systemLogs = [entry, ...(store.systemLogs || [])].slice(0, 100);
  writeLocalStore(store);
  return entry;
}
