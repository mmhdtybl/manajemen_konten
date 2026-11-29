import { describe, it, expect } from "vitest";
import { computeEmployeeShiftState } from "./shift-manager";
import {
  generateDirectEmployeeReply,
  generateMeetingResponses,
  generateItTeamDiagnosis,
} from "./services/ai-orchestrator";
import { readLocalStore } from "./prisma";

describe("Nexora Studio AI Employee System", () => {
  it("should have all 9 default AI employees loaded", () => {
    const store = readLocalStore();
    const employees = store.aiEmployees || [];
    expect(employees.length).toBe(9);

    const nicknames = employees.map((e) => e.nickname);
    expect(nicknames).toContain("Ibul");
    expect(nicknames).toContain("Qowiy");
    expect(nicknames).toContain("Bela");
    expect(nicknames).toContain("Apta");
    expect(nicknames).toContain("Angga");
    expect(nicknames).toContain("Bintang");
    expect(nicknames).toContain("Fikri");
    expect(nicknames).toContain("Faiz");
    expect(nicknames).toContain("Hana");
  });

  it("should calculate correct shift and commute status for employees", () => {
    const store = readLocalStore();
    const employees = store.aiEmployees || [];
    const ibul = employees.find((e) => e.nickname === "Ibul")!;

    // Jam 14:00 (siang) -> harus di kantor / WORKING
    const workState = computeEmployeeShiftState(ibul, { hour: 14, minute: 0 });
    expect(workState.locationStatus).toBe("AT_OFFICE");
    expect(workState.effectiveStatus).toBe("WORKING");
    expect(workState.currentMapPoint.x).toBe(52); // HQ Kota Magelang coordinate

    // Jam 11:45 (sebelum 12:00) -> sedang berangkat (COMMUTING_TO_OFFICE)
    const commuteState = computeEmployeeShiftState(ibul, { hour: 11, minute: 45 });
    expect(commuteState.locationStatus).toBe("COMMUTING_TO_OFFICE");
    expect(commuteState.commuteProgress).toBeGreaterThan(0);

    // Jam 23:00 (malam) -> di rumah (AT_HOME)
    const homeState = computeEmployeeShiftState(ibul, { hour: 23, minute: 0 });
    expect(homeState.locationStatus).toBe("AT_HOME");
    expect(homeState.currentMapPoint.x).toBe(ibul.homeLocation.x);
  });

  it("should answer work-status questions with the employee task", async () => {
    const store = readLocalStore();
    const angga = (store.aiEmployees || []).find((e) => e.nickname === "Angga")!;
    const reply = await generateDirectEmployeeReply({
      employee: angga,
      ceoMessage: "apa yang kamu kerjakan",
      recentHistory: [],
    });

    expect(reply).toContain(angga.currentTask);
    expect(reply).not.toContain("Untuk distribusi");
  });

  it("should generate 1-on-1 chat response for an AI employee", async () => {
    const store = readLocalStore();
    const employees = store.aiEmployees || [];
    const bela = employees.find((e) => e.nickname === "Bela")!;

    const reply = await generateDirectEmployeeReply({
      employee: bela,
      ceoMessage: "Bela, buatkan ide hook video 9:16 untuk produk fashion lokal",
      recentHistory: [],
    });

    expect(reply).toBeDefined();
    expect(reply.length).toBeGreaterThan(15);
    expect(typeof reply).toBe("string");
  }, 20000);

  it("should handle meeting room mention orchestration", async () => {
    const store = readLocalStore();
    const employees = store.aiEmployees || [];
    const participants = employees.slice(0, 4);

    const responses = await generateMeetingResponses({
      topic: "Peluncuran Konten TikTok Q4",
      ceoMessage: "@Ibul tolong pimpin rapat dan @Bela siapkan copywriternya",
      participants,
      allEmployees: employees,
    });

    expect(responses).toBeDefined();
    expect(responses.length).toBeGreaterThanOrEqual(1);

    const speakers = responses.map((r) => r.employee.nickname);
    // Harus merespons mention @Ibul dan @Bela
    expect(speakers.some((s) => s === "Ibul" || s === "Bela")).toBe(true);

    for (const r of responses) {
      expect(r.content.length).toBeGreaterThan(10);
    }
  }, 20000);

  it("should perform IT desk diagnosis and generate code patch", async () => {
    const result = await generateItTeamDiagnosis({
      title: "Repliz Gateway Rate Limit Error 429",
      category: "BACKEND",
      description: "Auto-upload ke TikTok sering gagal saat peak hour jam 18:00 WIB",
      stackTrace: "Error: 429 Too Many Requests at repliz.publishVideo (/lib/publishers/repliz.ts:88)",
    });

    expect(result).toBeDefined();
    expect(result.aiDiagnosis).toBeDefined();
    expect(result.aiDiagnosis.length).toBeGreaterThan(20);
    expect(result.suggestedPatch).toBeDefined();
    expect(result.suggestedPatch.length).toBeGreaterThan(10);
  }, 20000);
});
