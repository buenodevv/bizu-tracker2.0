"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpenCheck,
  Brain,
  ChevronDown,
  Flame,
  KeyRound,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Sun,
  Timer,
  TriangleAlert,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import type { AiProvider } from "@/context/StudyContext";
import { useTheme } from "@/context/ThemeContext";
import { AppCredits } from "@/components/common/AppCredits";
import { createClient } from "@/lib/supabase/client";
import type { ScoringSystem } from "@/types/database";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/edital", label: "Edital", icon: BookOpenCheck },
  { href: "/ciclo", label: "Ciclo", icon: RefreshCw },
  { href: "/cronometro", label: "Cronômetro", icon: Timer },
  { href: "/bizuario", label: "Bizuário", icon: Lightbulb },
  { href: "/flashcards", label: "Flashcards", icon: Brain },
];

export function formatClock(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const {
    userEmail,
    clientNow,
    exams,
    activeExam,
    subjects,
    flashcards,
    selectExam,
    createExam,
    timer,
    elapsedSeconds,
    toggleTimer,
    geminiApiKey,
    setGeminiApiKey,
    deepseekApiKey,
    setDeepseekApiKey,
    aiProvider,
    setAiProvider,
  } = useStudy();

  const [showNewExamModal, setShowNewExamModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [modalProvider, setModalProvider] = useState<AiProvider>(aiProvider);
  const [tempKey, setTempKey] = useState(geminiApiKey);

  const activeAiKey =
    aiProvider === "deepseek" ? deepseekApiKey : geminiApiKey;
  const modalKey =
    modalProvider === "deepseek" ? deepseekApiKey : geminiApiKey;

  // New exam form
  const [examTitle, setExamTitle] = useState("");
  const [examBoard, setExamBoard] = useState("Cebraspe");
  const [position, setPosition] = useState("");
  const [examDate, setExamDate] = useState("");
  const [scoringSystem, setScoringSystem] =
    useState<ScoringSystem>("multiple_choice");
  const [weeklyGoal, setWeeklyGoal] = useState(20);
  const [creatingExam, setCreatingExam] = useState(false);

  const timerSubject = useMemo(
    () => subjects.find((s) => s.id === timer.subjectId),
    [subjects, timer.subjectId]
  );

  // Update browser tab title when timer is active
  useEffect(() => {
    if (timer.isRunning || elapsedSeconds > 0) {
      const prefix = timer.isRunning ? "▶" : "⏸";
      const subName = timerSubject?.name || "Estudo";
      document.title = `${prefix} ${formatClock(elapsedSeconds)} • ${subName} | Bizu Tracker`;
    } else {
      document.title = "Bizu Tracker — Estudo Estratégico para Concursos";
    }
  }, [timer.isRunning, elapsedSeconds, timerSubject]);

  const dueFlashcardsCount = useMemo(() => {
    if (!clientNow) return 0;
    const nowIso = clientNow.toISOString();
    return flashcards.filter((f) => f.next_review_at <= nowIso).length;
  }, [flashcards, clientNow]);

  function openAiModal() {
    setModalProvider(aiProvider);
    setTempKey(aiProvider === "deepseek" ? deepseekApiKey : geminiApiKey);
    setShowAiModal(true);
  }

  function switchProvider(provider: AiProvider) {
    setModalProvider(provider);
    setTempKey(provider === "deepseek" ? deepseekApiKey : geminiApiKey);
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    if (!examTitle.trim()) return;
    setCreatingExam(true);
    try {
      await createExam({
        title: examTitle.trim(),
        examBoard: examBoard.trim(),
        position: position.trim(),
        examDate: examDate || null,
        scoringSystem,
        weeklyHoursGoal: Number(weeklyGoal) || 20,
      });
      setExamTitle("");
      setPosition("");
      setExamDate("");
      setShowNewExamModal(false);
    } finally {
      setCreatingExam(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white/95 dark:bg-slate-950/90 border-r border-slate-200 dark:border-slate-800/80 z-30 shadow-sm dark:shadow-none">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-600/25 shrink-0">
              B
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Bizu Tracker
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Alta Performance
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            title={
              theme === "dark" ? "Mudar para Modo Claro" : "Mudar para Modo Escuro"
            }
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer shrink-0"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-600" />
            )}
          </button>
        </div>

        {/* Seletor de Concurso Ativo */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              Concurso Alvo
            </span>
            <button
              type="button"
              onClick={() => setShowNewExamModal(true)}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Novo
            </button>
          </div>
          {exams.length > 0 ? (
            <div className="relative">
              <select
                value={activeExam?.id || ""}
                onChange={(e) => selectExam(e.target.value)}
                className="w-full appearance-none rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 pr-8 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              >
                {exams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.title} {exam.exam_board ? `(${exam.exam_board})` : ""}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowNewExamModal(true)}
              className="w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 py-2 text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white transition cursor-pointer"
            >
              + Cadastrar Primeiro Edital
            </button>
          )}
        </div>

        {/* Navegação */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-indigo-50 dark:bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900/70"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${
                      active
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-slate-400 dark:text-slate-400"
                    }`}
                  />
                  {item.label}
                </span>
                {item.href === "/flashcards" && dueFlashcardsCount > 0 && (
                  <span className="rounded-full bg-amber-100 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-500/40 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    {dueFlashcardsCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Rodapé Sidebar */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/90 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {theme === "dark" ? (
                <Moon className="w-3.5 h-3.5 text-indigo-400" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-500" />
              )}
              Aparência
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {theme === "dark" ? "Escuro" : "Claro"}
            </span>
          </button>

          <button
            type="button"
            onClick={openAiModal}
            className="w-full flex items-center justify-between rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/90 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <KeyRound className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              IA
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                activeAiKey
                  ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
              }`}
            >
              {activeAiKey
                ? `${aiProvider === "deepseek" ? "DeepSeek" : "Gemini"} ativo`
                : "Configurar"}
            </span>
          </button>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[165px]">
              {userEmail || "Sincronizado"}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              title="Sair da conta"
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Conteúdo Principal */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen pb-20 md:pb-6">
        {/* Topbar Mobile + Mini Cronômetro Flutuante */}
        <header className="sticky top-0 z-20 backdrop-blur-md bg-white/85 dark:bg-[#090d16]/85 border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 md:hidden min-w-0">
            <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-sm text-white shrink-0">
              B
            </div>
            {exams.length > 0 ? (
              <select
                value={activeExam?.id || ""}
                onChange={(e) => selectExam(e.target.value)}
                className="rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-white max-w-[155px] truncate"
              >
                {exams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.title}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                Bizu Tracker
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowNewExamModal(true)}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400"
              title="Novo Concurso"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Info Concurso no Desktop */}
          <div className="hidden md:flex items-center gap-3">
            {activeExam ? (
              <>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {activeExam.title}
                </span>
                {activeExam.exam_board && (
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 px-2.5 py-0.5 text-xs text-slate-700 dark:text-slate-300">
                    Banca {activeExam.exam_board}
                  </span>
                )}
                {activeExam.exam_date && (
                  <span className="rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1">
                    <Flame className="w-3 h-3" />
                    Prova:{" "}
                    {new Date(
                      activeExam.exam_date + "T12:00:00"
                    ).toLocaleDateString("pt-BR")}
                  </span>
                )}
              </>
            ) : (
              <span className="text-sm text-slate-500 dark:text-slate-400">
                Selecione ou crie seu edital alvo para começar
              </span>
            )}
          </div>

          {/* Mini Cronômetro Global Ativo + Atalhos */}
          <div className="flex items-center gap-2 ml-auto">
            {(timer.isRunning || elapsedSeconds > 0) && (
              <div className="flex items-center gap-2 rounded-full bg-indigo-50 dark:bg-indigo-950/90 border border-indigo-200 dark:border-indigo-500/40 pl-3 pr-1.5 py-1 shadow-sm dark:shadow-lg">
                <span
                  className={`h-2 w-2 rounded-full ${
                    timer.isRunning
                      ? "bg-emerald-500 dark:bg-emerald-400 animate-pulse"
                      : "bg-amber-500 dark:bg-amber-400"
                  }`}
                />
                <Link
                  href="/cronometro"
                  className="text-xs font-mono font-bold text-indigo-950 dark:text-white hover:text-indigo-700 dark:hover:text-indigo-200 flex items-center gap-1.5"
                >
                  <span>{formatClock(elapsedSeconds)}</span>
                  {timerSubject && (
                    <span className="hidden sm:inline text-[11px] font-sans font-normal text-indigo-700 dark:text-indigo-200 max-w-[130px] truncate">
                      • {timerSubject.name}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={toggleTimer}
                  className="h-6 w-6 rounded-full bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center text-white cursor-pointer"
                  title={timer.isRunning ? "Pausar" : "Retomar"}
                >
                  {timer.isRunning ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3 ml-0.5" />
                  )}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="md:hidden p-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              title={
                theme === "dark"
                  ? "Mudar para Modo Claro"
                  : "Mudar para Modo Escuro"
              }
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600" />
              )}
            </button>

            <button
              type="button"
              onClick={openAiModal}
              className="md:hidden p-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
              title="Configurar IA"
            >
              <KeyRound className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="md:hidden p-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <AppCredits className="px-4 sm:px-8 pb-6 pt-2 max-w-7xl w-full mx-auto" />
      </div>

      {/* Bottom Navigation Mobile (PWA) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1 py-1.5 flex items-center justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center px-2 py-1 rounded-xl text-[10px] font-medium transition ${
                active
                  ? "text-indigo-600 dark:text-indigo-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{item.label}</span>
              {item.href === "/flashcards" && dueFlashcardsCount > 0 && (
                <span className="absolute top-0.5 right-1.5 h-4 min-w-4 px-1 rounded-full bg-amber-500 text-[9px] font-bold text-slate-950 flex items-center justify-center">
                  {dueFlashcardsCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Modal Novo Concurso */}
      {showNewExamModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Novo Concurso / Edital Alvo
              </h2>
              <button
                type="button"
                onClick={() => setShowNewExamModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nome do Concurso *
                </label>
                <input
                  type="text"
                  required
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="Ex: Polícia Federal, TRF-3, Receita Federal..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Banca Examinadora
                  </label>
                  <input
                    type="text"
                    value={examBoard}
                    onChange={(e) => setExamBoard(e.target.value)}
                    placeholder="Cebraspe, FGV, FCC, Vunesp..."
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cargo
                  </label>
                  <input
                    type="text"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="Ex: Agente / Analista"
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Data Prevista da Prova
                  </label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Meta de Horas Líquidas / Semana
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={80}
                    value={weeklyGoal}
                    onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Sistema de Pontuação da Banca
                </label>
                <select
                  value={scoringSystem}
                  onChange={(e) =>
                    setScoringSystem(e.target.value as ScoringSystem)
                  }
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="multiple_choice">
                    Múltipla Escolha Tradicional (FGV, FCC, Vunesp...)
                  </option>
                  <option value="right_minus_wrong">
                    Certo / Errado — 1 Errada anula 1 Certa (estilo Cebraspe)
                  </option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewExamModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingExam}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {creatingExam ? "Salvando..." : "Criar Concurso"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Configuração de IA */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Assistente de IA
              </h2>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              O Bizu Tracker funciona 100% manualmente (inclusive com parser
              local de editais). Para usar IA na verticalização de textos de
              PDF e na transformação de questões erradas em Bizus + Flashcards,
              escolha o provedor e informe a chave correspondente.
            </p>

            {!activeAiKey && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/40 p-3 flex items-start gap-2">
                <TriangleAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                  O provedor ativo{" "}
                  <strong>
                    {aiProvider === "deepseek" ? "DeepSeek" : "Gemini"}
                  </strong>{" "}
                  está sem chave. As funções de IA (verticalizar edital e gerar
                  Bizu/Flashcards) ficarão indisponíveis até você salvar uma
                  chave válida.
                </p>
              </div>
            )}

            {/* Seletor de Provedor */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => switchProvider("gemini")}
                className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                  modalProvider === "gemini"
                    ? "bg-indigo-50 dark:bg-indigo-600/15 border-indigo-400 dark:border-indigo-500/50"
                    : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-800 hover:border-slate-400"
                }`}
              >
                <span className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    Google Gemini
                  </span>
                  {aiProvider === "gemini" && (
                    <span className="rounded bg-indigo-600 text-white px-1.5 py-0.5 text-[9px] font-bold">
                      Ativo
                    </span>
                  )}
                </span>
                <span
                  className={`block mt-1 text-[10px] font-medium ${
                    geminiApiKey
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {geminiApiKey ? "Chave salva" : "Sem chave"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => switchProvider("deepseek")}
                className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                  modalProvider === "deepseek"
                    ? "bg-indigo-50 dark:bg-indigo-600/15 border-indigo-400 dark:border-indigo-500/50"
                    : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-800 hover:border-slate-400"
                }`}
              >
                <span className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    DeepSeek
                  </span>
                  {aiProvider === "deepseek" && (
                    <span className="rounded bg-indigo-600 text-white px-1.5 py-0.5 text-[9px] font-bold">
                      Ativo
                    </span>
                  )}
                </span>
                <span
                  className={`block mt-1 text-[10px] font-medium ${
                    deepseekApiKey
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {deepseekApiKey ? "Chave salva" : "Sem chave"}
                </span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {modalProvider === "deepseek"
                  ? "Chave DeepSeek API (salva apenas neste navegador)"
                  : "Chave Gemini API (salva apenas neste navegador)"}
              </label>
              <input
                type="password"
                value={tempKey}
                onChange={(e) => setTempKey(e.target.value)}
                placeholder={
                  modalProvider === "deepseek"
                    ? "sk-..."
                    : "AIzaSy..."
                }
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                {modalProvider === "deepseek" ? (
                  <>
                    Obtenha sua chave em{" "}
                    <span className="text-indigo-600 dark:text-indigo-300 font-semibold">
                      platform.deepseek.com
                    </span>{" "}
                    ou defina{" "}
                    <code className="text-indigo-600 dark:text-indigo-300 font-semibold">
                      DEEPSEEK_API_KEY
                    </code>{" "}
                    no{" "}
                    <code className="text-indigo-600 dark:text-indigo-300 font-semibold">
                      .env.local
                    </code>
                    .
                  </>
                ) : (
                  <>
                    Obtenha sua chave no Google AI Studio ou defina{" "}
                    <code className="text-indigo-600 dark:text-indigo-300 font-semibold">
                      GEMINI_API_KEY
                    </code>{" "}
                    no{" "}
                    <code className="text-indigo-600 dark:text-indigo-300 font-semibold">
                      .env.local
                    </code>
                    .
                  </>
                )}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              {modalKey && (
                <button
                  type="button"
                  onClick={() => {
                    if (modalProvider === "deepseek") {
                      setDeepseekApiKey("");
                    } else {
                      setGeminiApiKey("");
                    }
                    setTempKey("");
                  }}
                  className="px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-500/40 text-xs text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                >
                  Remover Chave
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (modalProvider === "deepseek") {
                    setDeepseekApiKey(tempKey);
                  } else {
                    setGeminiApiKey(tempKey);
                  }
                  setAiProvider(modalProvider);
                  setShowAiModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
              >
                Salvar Configuração
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
