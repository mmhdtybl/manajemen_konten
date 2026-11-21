import {
  readLocalStore,
  writeLocalStore,
  EmployeeActivityRecord,
  EmployeeActionType,
} from "@/lib/prisma";

/**
 * Mencatat setiap aktivitas karyawan AI secara otomatis ke EmployeeActivity
 * dan memperbarui currentTask karyawan terkait.
 */
export function logEmployeeActivity(params: {
  employeeId: string;
  actionType: EmployeeActionType;
  title: string;
  description: string;
  status?: "IN_PROGRESS" | "COMPLETED" | "FAILED";
  relatedEntityId?: string | null;
  durationMs?: number | null;
  updateCurrentTask?: string;
}): EmployeeActivityRecord {
  const store = readLocalStore();
  const record: EmployeeActivityRecord = {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    employeeId: params.employeeId,
    actionType: params.actionType,
    title: params.title,
    description: params.description,
    status: params.status || "COMPLETED",
    relatedEntityId: params.relatedEntityId || null,
    durationMs: params.durationMs ?? 1800,
    createdAt: new Date().toISOString(),
  };

  store.employeeActivities = [
    record,
    ...(store.employeeActivities || []),
  ].slice(0, 150);

  if (params.updateCurrentTask && Array.isArray(store.aiEmployees)) {
    store.aiEmployees = store.aiEmployees.map((emp) =>
      emp.id === params.employeeId
        ? {
            ...emp,
            currentTask: params.updateCurrentTask || emp.currentTask,
            updatedAt: new Date().toISOString(),
          }
        : emp
    );
  }

  writeLocalStore(store);
  return record;
}
