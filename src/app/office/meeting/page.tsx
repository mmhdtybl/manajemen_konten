"use client";

import React, { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  MessagesSquare,
  Sparkles,
  Send,
  Plus,
  FileText,
  Wrench,
  CheckCircle2,
  Users,
  Copy,
  AtSign,
  Check,
} from "lucide-react";

interface AiEmployee {
  id: string;
  name: string;
  nickname: string;
  role: string;
  department: "CONTENT" | "MARKETING" | "IT";
  avatarUrl: string;
}

interface MeetingMessage {
  id: string;
  sessionId: string;
  senderType: "CEO" | "AI_EMPLOYEE";
  employeeId: string | null;
  content: string;
  createdAt: string;
  employee?: AiEmployee | null;
  metadata?: {
    suggestedBrief?: {
      title: string;
      promptTemplate: string;
    };
    suggestedTicket?: {
      title: string;
      type: "BUG" | "FEATURE";
      category: "FRONTEND" | "BACKEND" | "ARCHITECTURE" | "QA";
      description: string;
      suggestedPatch?: string;
    };
    codeSnippet?: string;
  };
}

interface MeetingSession {
  id: string;
  title: string;
  topic: string;
  participantIds: string[];
  summary: string | null;
  createdAt: string;
}

function MeetingRoomContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [sessions, setSessions] = useState<MeetingSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MeetingMessage[]>([]);
  const [employees, setEmployees] = useState<AiEmployee[]>([]);

  // New session modal
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTopic, setNewTopic] = useState("");
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [creatingSession, setCreatingSession] = useState(false);

  // Chat input
  const [inputMessage, setInputMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [endingMeeting, setEndingMeeting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchMeetingData = useCallback(
    async (sessId?: string) => {
      try {
        const url = sessId
          ? `/api/ai-team/meeting?sessionId=${sessId}`
          : "/api/ai-team/meeting";
        const res = await fetch(url);
        const data = await res.json();
        setSessions(data.sessions || []);
        setActiveSessionId(data.activeSessionId || null);
        setMessages(data.messages || []);
        setEmployees(data.employees || []);
        if (selectedParticipants.length === 0 && data.employees?.length) {
          setSelectedParticipants(data.employees.map((e: AiEmployee) => e.id));
        }
      } catch {
        toast.error("Gagal memuat ruang rapat AI");
      }
    },
    [selectedParticipants.length]
  );

  useEffect(() => {
    fetchMeetingData();
  }, [fetchMeetingData]);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setIsNewModalOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  async function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newTopic.trim()) {
      toast.error("Judul dan topik rapat wajib diisi");
      return;
    }
    if (selectedParticipants.length === 0) {
      toast.error("Pilih minimal satu staf AI");
      return;
    }

    setCreatingSession(true);
    try {
      const res = await fetch("/api/ai-team/meeting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_SESSION",
          title: newTitle,
          topic: newTopic,
          participantIds: selectedParticipants,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat sesi rapat");

      toast.success("Sesi rapat baru dimulai!");
      setIsNewModalOpen(false);
      setNewTitle("");
      setNewTopic("");
      setSessions((prev) => [data.session, ...prev]);
      setActiveSessionId(data.session.id);
      setMessages(data.messages || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat sesi");
    } finally {
      setCreatingSession(false);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSessionId || !inputMessage.trim() || sending) return;

    const content = inputMessage.trim();
    setInputMessage("");
    setSending(true);

    const tempCeoMsg: MeetingMessage = {
      id: `temp_${Date.now()}`,
      sessionId: activeSessionId,
      senderType: "CEO",
      employeeId: null,
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempCeoMsg]);

    try {
      const res = await fetch("/api/ai-team/meeting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SEND_MESSAGE",
          sessionId: activeSessionId,
          content,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memproses diskusi");

      if (data.aiMessages) {
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempCeoMsg.id),
          data.ceoMessage,
          ...data.aiMessages,
        ]);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memproses balasan AI"
      );
    } finally {
      setSending(false);
    }
  }

  async function handleEndMeeting() {
    if (!activeSessionId) return;
    setEndingMeeting(true);
    try {
      const res = await fetch("/api/ai-team/meeting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "END_MEETING",
          sessionId: activeSessionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal merangkum rapat");

      toast.success("Notulen rapat & Action Items berhasil dibuat!");
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSessionId ? data.session : s))
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyelesaikan rapat"
      );
    } finally {
      setEndingMeeting(false);
    }
  }

  async function handleSaveBrief(brief: {
    title: string;
    promptTemplate: string;
  }) {
    try {
      const res = await fetch("/api/briefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: brief.title,
          promptTemplate: brief.promptTemplate,
          referenceImages: [],
          videosPerRun: 2,
          intervalHours: 6,
          isActive: true,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan ke AI Brief");
      toast.success("Disimpan ke AI Briefs! Mengalihkan...");
      router.push("/briefs");
    } catch {
      toast.error("Gagal menyimpan ke AI Brief");
    }
  }

  async function handleCreateTicketFromMeeting(ticket: {
    title: string;
    type: "BUG" | "FEATURE";
    category: "FRONTEND" | "BACKEND" | "ARCHITECTURE" | "QA";
    description: string;
    suggestedPatch?: string;
  }) {
    try {
      const res = await fetch("/api/it-desk/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_TICKET",
          title: ticket.title,
          type: ticket.type,
          category: ticket.category,
          description: ticket.description,
          suggestedPatch: ticket.suggestedPatch || "",
        }),
      });
      if (!res.ok) throw new Error("Gagal membuat tiket IT");
      toast.success("Tiket IT dibuat & dialihkan ke IT Control Desk!");
      router.push("/office/it-desk");
    } catch {
      toast.error("Gagal membuat tiket perbaikan IT");
    }
  }

  function handleInsertMention(nickname: string) {
    setInputMessage((prev) => `${prev}@${nickname} `);
  }

  function copySnippet(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Snippet disalin!");
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#111113] via-[#15131C] to-[#111113] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400 ring-1 ring-violet-500/30">
            <MessagesSquare className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white">
                AI Meeting Room (Multi-Agent Discussion)
              </h1>
              <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-xs font-semibold text-violet-300 ring-1 ring-violet-500/30">
                CEO Executive
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Panggil anggota tim dengan @Panggilan • AI langsung menghasilkan
              Brief 9:16 & Tiket IT siap eksekusi
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-violet-500/25 transition hover:from-violet-500 hover:to-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+ Rapat Baru</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Left Sessions Sidebar + Right Active Meeting Room */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Left: Sessions & Participants List */}
        <div className="space-y-4 lg:col-span-1">
          {/* Active Participants in Current Session */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E11] p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-white/[0.06] pb-2">
              <div className="flex items-center gap-1.5">
                <Users className="h-4 w-4 text-violet-400" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Peserta Rapat
                </span>
              </div>
              <span className="text-[10px] text-zinc-400">Klik @Mention</span>
            </div>
            <div className="space-y-2">
              {employees.map((emp) => {
                const isParticipant =
                  activeSession?.participantIds.includes(emp.id) ?? true;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => handleInsertMention(emp.nickname)}
                    title={`Panggil @${emp.nickname}`}
                    className={`flex w-full items-center justify-between rounded-xl p-2 text-left transition ${
                      isParticipant
                        ? "bg-black/30 hover:bg-violet-500/10 hover:ring-1 hover:ring-violet-500/30"
                        : "opacity-40"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={emp.avatarUrl}
                        alt={emp.nickname}
                        className="h-7 w-7 rounded-full bg-zinc-800 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-zinc-200">
                          {emp.nickname}
                        </p>
                        <p className="truncate text-[10px] text-zinc-400">
                          {emp.role.split("(")[0]}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-violet-400">
                      @{emp.nickname}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Session History */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E11] p-4 shadow-xl">
            <h3 className="mb-3 text-xs font-bold text-zinc-400 uppercase tracking-wider border-b border-white/[0.06] pb-2">
              Riwayat Sesi Diskusi
            </h3>
            <div className="space-y-2">
              {sessions.map((sess) => (
                <button
                  key={sess.id}
                  type="button"
                  onClick={() => {
                    setActiveSessionId(sess.id);
                    fetchMeetingData(sess.id);
                  }}
                  className={`w-full rounded-xl p-3 text-left transition ${
                    activeSessionId === sess.id
                      ? "border border-violet-500/40 bg-violet-500/15 text-white"
                      : "border border-white/[0.05] bg-black/20 text-zinc-400 hover:bg-white/[0.03]"
                  }`}
                >
                  <p className="truncate text-xs font-bold text-zinc-200">
                    {sess.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[10px] text-zinc-400">
                    {sess.topic}
                  </p>
                  {sess.summary && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-medium text-emerald-400">
                      <CheckCircle2 className="h-2.5 w-2.5" /> Selesai
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Active Chat Room Feed */}
        <div className="flex h-[720px] flex-col rounded-2xl border border-white/[0.08] bg-[#0E0E11] shadow-2xl lg:col-span-3">
          {/* Active Session Header */}
          <div className="flex items-center justify-between border-b border-white/[0.08] bg-black/30 px-5 py-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-bold text-white">
                  {activeSession?.title || "Pilih atau Buat Sesi Rapat"}
                </h2>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400 ring-1 ring-emerald-500/30">
                  LIVE
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-zinc-400">
                Topik: {activeSession?.topic || "Diskusi Tim AI"}
              </p>
            </div>

            <button
              type="button"
              onClick={handleEndMeeting}
              disabled={endingMeeting || !activeSessionId}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {endingMeeting ? "Merangkum..." : "End Meeting & Summary"}
              </span>
            </button>
          </div>

          {/* Action Items / Summary Banner (if ended) */}
          {activeSession?.summary && (
            <div className="border-b border-emerald-500/25 bg-gradient-to-r from-emerald-950/30 to-black/40 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <Sparkles className="h-4 w-4" />
                <span>Notulen & Action Items CEO (oleh Ibul):</span>
              </div>
              <div className="mt-2 whitespace-pre-line text-xs text-zinc-300 leading-relaxed font-sans bg-black/40 p-3 rounded-xl border border-emerald-500/20">
                {activeSession.summary}
              </div>
            </div>
          )}

          {/* Messages Feed */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((msg) => {
              const isCeo = msg.senderType === "CEO";
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${
                    isCeo ? "flex-row-reverse" : "flex-row"
                  }`}
                >
                  {/* Avatar */}
                  <div className="shrink-0">
                    {isCeo ? (
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold text-xs ring-2 ring-indigo-400 shadow-md">
                        CEO
                      </div>
                    ) : (
                      <img
                        src={
                          msg.employee?.avatarUrl ||
                          "https://api.dicebear.com/9.x/notionists/svg?seed=Staff"
                        }
                        alt={msg.employee?.nickname || "AI"}
                        className="h-9 w-9 rounded-xl bg-zinc-800 object-cover ring-1 ring-white/10"
                      />
                    )}
                  </div>

                  {/* Message Bubble & Action Buttons */}
                  <div
                    className={`max-w-[78%] space-y-2 ${
                      isCeo ? "items-end" : "items-start"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-zinc-300">
                        {isCeo
                          ? "CEO (Anda)"
                          : `${msg.employee?.name || "Karyawan AI"} (${
                              msg.employee?.nickname || "AI"
                            })`}
                      </span>
                      {!isCeo && msg.employee?.role && (
                        <span className="text-[10px] text-zinc-500">
                          • {msg.employee.role}
                        </span>
                      )}
                    </div>

                    <div
                      className={`rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                        isCeo
                          ? "bg-indigo-600 text-white rounded-tr-none shadow-md"
                          : "bg-[#15151A] text-zinc-200 rounded-tl-none border border-white/[0.08] shadow-md"
                      }`}
                    >
                      {msg.content}
                    </div>

                    {/* Actionable Button 1: Simpan ke AI Brief (from Bela/Content) */}
                    {msg.metadata?.suggestedBrief && (
                      <div className="rounded-xl border border-pink-500/30 bg-pink-950/20 p-3 shadow-md">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-pink-400" />
                            <span className="text-xs font-bold text-pink-200">
                              {msg.metadata.suggestedBrief.title}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveBrief(msg.metadata!.suggestedBrief!)
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-pink-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-pink-500"
                          >
                            <FileText className="h-3 w-3" />
                            <span>Simpan ke AI Brief</span>
                          </button>
                        </div>
                        <p className="mt-2 text-[11px] text-zinc-300 font-mono bg-black/40 p-2 rounded-lg line-clamp-3">
                          {msg.metadata.suggestedBrief.promptTemplate}
                        </p>
                      </div>
                    )}

                    {/* Actionable Button 2: Buat Tiket Perbaikan IT (from IT team) */}
                    {msg.metadata?.suggestedTicket && (
                      <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3 shadow-md">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Wrench className="h-4 w-4 text-cyan-400" />
                            <span className="text-xs font-bold text-cyan-200">
                              {msg.metadata.suggestedTicket.title}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleCreateTicketFromMeeting(
                                msg.metadata!.suggestedTicket!
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-cyan-500"
                          >
                            <Wrench className="h-3 w-3" />
                            <span>Buat Tiket Perbaikan IT</span>
                          </button>
                        </div>
                        <p className="mt-2 text-[11px] text-zinc-300">
                          {msg.metadata.suggestedTicket.description}
                        </p>
                        {msg.metadata.suggestedTicket.suggestedPatch && (
                          <div className="relative mt-2">
                            <pre className="overflow-x-auto rounded-lg bg-black/60 p-2.5 font-mono text-[10px] text-emerald-400">
                              {msg.metadata.suggestedTicket.suggestedPatch}
                            </pre>
                            <button
                              type="button"
                              onClick={() =>
                                copySnippet(
                                  msg.metadata!.suggestedTicket!.suggestedPatch!,
                                  msg.id
                                )
                              }
                              className="absolute top-2 right-2 rounded bg-white/10 p-1 text-zinc-300 hover:bg-white/20"
                            >
                              {copiedId === msg.id ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-violet-400 animate-pulse">
                <Sparkles className="h-4 w-4" />
                <span>Tim AI sedang berdiskusi merespons arahan CEO...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Mention Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] bg-black/20 px-4 py-2 text-xs">
            <span className="text-zinc-500 font-medium flex items-center gap-1">
              <AtSign className="h-3 w-3" /> Panggil:
            </span>
            {employees.map((emp) => (
              <button
                key={`btn_ment_${emp.id}`}
                type="button"
                onClick={() => handleInsertMention(emp.nickname)}
                className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] text-zinc-300 hover:bg-violet-500/20 hover:text-violet-300 transition"
              >
                @{emp.nickname}
              </button>
            ))}
          </div>

          {/* Chat Input Form */}
          <form
            onSubmit={handleSendMessage}
            className="border-t border-white/[0.08] bg-black/40 p-4"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Beri arahan untuk tim (contoh: @Bela buatkan prompt lookbook OOTD 9:16 atau @Faiz cek API)..."
                className="flex-1 rounded-xl border border-white/[0.1] bg-[#141418] px-4 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !inputMessage.trim()}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-md shadow-violet-500/20 transition hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Kirim</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* MODAL: CREATE NEW MEETING SESSION */}
      <AnimatePresence>
        {isNewModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#111114] p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/20 text-violet-400">
                    <MessagesSquare className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    Buka Sesi Rapat AI Baru
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="text-zinc-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateSession} className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-zinc-300">
                    Judul Rapat
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Contoh: Rapat Evaluasi Video OOTD & Kesiapan Live TikTok"
                    className="mt-1 w-full rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-300">
                    Topik / Agenda Diskusi
                  </label>
                  <textarea
                    rows={3}
                    value={newTopic}
                    onChange={(e) => setNewTopic(e.target.value)}
                    placeholder="Tulis topik spesifik, target konversi keranjang kuning/oren, atau kendala teknis yang ingin diselesaikan bersama..."
                    className="mt-1 w-full rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-300">
                    Pilih Peserta Rapat (Karyawan AI)
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                    {employees.map((emp) => {
                      const isChecked = selectedParticipants.includes(emp.id);
                      return (
                        <label
                          key={emp.id}
                          className={`flex items-center gap-2 rounded-lg border p-2 cursor-pointer transition ${
                            isChecked
                              ? "border-violet-500/50 bg-violet-500/15 text-white"
                              : "border-white/[0.06] bg-black/30 text-zinc-400"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedParticipants((p) => [...p, emp.id]);
                              } else {
                                setSelectedParticipants((p) =>
                                  p.filter((id) => id !== emp.id)
                                );
                              }
                            }}
                            className="rounded border-white/20 bg-black/40 text-violet-600 accent-violet-600"
                          />
                          <span className="truncate text-xs font-medium">
                            {emp.name} ({emp.nickname})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNewModalOpen(false)}
                    className="rounded-xl border border-white/[0.08] px-4 py-2 text-xs font-semibold text-zinc-400 hover:bg-white/[0.04]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={creatingSession}
                    className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
                  >
                    {creatingSession ? "Memulai Rapat..." : "Mulai Rapat"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function MeetingRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-96 items-center justify-center text-xs text-zinc-500">
          Memuat Ruang Rapat AI...
        </div>
      }
    >
      <MeetingRoomContent />
    </Suspense>
  );
}
