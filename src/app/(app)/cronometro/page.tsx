"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  History,
  Lightbulb,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { formatClock } from "@/components/layout/AppShell";
import { EmptyExamState } from "@/components/common/EmptyExamState";
import { createClient } from "@/lib/supabase/client";
import type { StudyType } from "@/types/database";

const STUDY_TYPES: Array<{ value: StudyType; label: string }> = [
  { value: "theory", label: "Teoria / PDF / Vídeo" },
  { value: "questions", label: "Bateria de Questões" },
  { value: "review", label: "Revisão Ativa" },
  { value: "flashcards", label: "Flashcards" },
  { value: "simulado", label: "Simulado" },
];

export default function CronometroPage() {
  const supabase = useMemo(() => createClient(), []);
  const {
    loading,
    activeExam,
    subjects,
    topics,
    cycleBlocks,
    sessions,
    timer,
    elapsedSeconds,
    toggleTimer,
    pauseTimer,
    resetTimer,
    updateTimerConfig,
    recordStudySession,
    refreshData,
  } = useStudy();

  const [questionsAttempted, setQuestionsAttempted] = useState(0);
  const [questionsCorrect, setQuestionsCorrect] = useState(0);
  const [notes, setNotes] = useState("");
  const [manualMinutes, setManualMinutes] = useState<string>("");
  const [markTheoryDone, setMarkTheoryDone] = useState(false);
  const [markReviewDone, setMarkReviewDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (subjects.length > 0 && !timer.subjectId) {
      updateTimerConfig({ subjectId: subjects[0].id });
    }
  }, [subjects, timer.subjectId, updateTimerConfig]);

  const filteredTopics = useMemo(
    () => topics.filter((t) => t.subject_id === timer.subjectId),
    [topics, timer.subjectId]
  );

  const matchingBlocks = useMemo(
    () => cycleBlocks.filter((b) => b.subject_id === timer.subjectId),
    [cycleBlocks, timer.subjectId]
  );

  const topicLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of topics) {
      map.set(t.id, `${t.code ? `${t.code} - ` : ""}${t.title}`);
    }
    return map;
  }, [topics]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="text-sm">Preparando cronômetro líquido...</p>
      </div>
    );
  }

  if (!activeExam) {
    return <EmptyExamState />;
  }

  const targetSeconds =
    timer.mode === "pomodoro" ? timer.pomodoroMinutes * 60 : 0;
  const displaySeconds =
    timer.mode === "pomodoro"
      ? Math.max(0, targetSeconds - elapsedSeconds)
      : elapsedSeconds;
  const pomodoroPct =
    timer.mode === "pomodoro" && targetSeconds > 0
      ? Math.min(100, Math.round((elapsedSeconds / targetSeconds) * 100))
      : 0;

  async function handleSaveSession(e: React.FormEvent) {
    e.preventDefault();
    if (!timer.subjectId) return;

    pauseTimer();
    const effectiveSeconds =
      manualMinutes && Number(manualMinutes) > 0
        ? Math.round(Number(manualMinutes) * 60)
        : elapsedSeconds;

    if (effectiveSeconds < 10) {
      alert(
        "Inicie o cronômetro por pelo menos alguns segundos ou preencha o campo 'Tempo Manual (min)' para registrar um estudo já feito."
      );
      return;
    }

    setSaving(true);
    try {
      await recordStudySession({
        subjectId: timer.subjectId,
        topicId: timer.topicId || null,
        cycleBlockId: timer.cycleBlockId || null,
        studyType: timer.studyType,
        durationSeconds: effectiveSeconds,
        questionsAttempted,
        questionsCorrect: Math.min(questionsAttempted, questionsCorrect),
        notes,
        markTheoryDone,
        markReviewDone,
        markQuestionsDone: questionsAttempted > 0,
      });

      setQuestionsAttempted(0);
      setQuestionsCorrect(0);
      setNotes("");
      setManualMinutes("");
      setMarkTheoryDone(false);
      setMarkReviewDone(false);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 4000);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSession(sessionId: string) {
    await supabase.from("study_sessions").delete().eq("id", sessionId);
    await refreshData();
  }

  const activeSubject = subjects.find((s) => s.id === timer.subjectId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Cronômetro de Horas Líquidas
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pause sempre que interromper a leitura. O tempo real alimenta seu
            Ciclo e o Edital automaticamente.
          </p>
        </div>

        {timer.subjectId && (
          <Link
            href={`/bizuario?subjectId=${timer.subjectId}${
              timer.topicId ? `&topicId=${timer.topicId}` : ""
            }`}
            className="rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-300 dark:border-amber-500/30 px-4 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-2 shadow-sm dark:shadow-none"
          >
            <Lightbulb className="w-4 h-4" />
            Errou uma questão? Registrar Bizu
          </Link>
        )}
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center space-y-3 shadow-sm dark:shadow-none">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Cadastre pelo menos uma disciplina no Edital antes de iniciar o
            cronômetro.
          </p>
          <Link
            href="/edital"
            className="inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Ir para o Edital
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Relógio Central */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-sm dark:shadow-none">
            {/* Seletor Modo Livre vs Pomodoro */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-950 p-1 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => updateTimerConfig({ mode: "free" })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    timer.mode === "free"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Cronômetro Livre
                </button>
                <button
                  type="button"
                  onClick={() => updateTimerConfig({ mode: "pomodoro" })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    timer.mode === "pomodoro"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Pomodoro
                </button>
              </div>

              {timer.mode === "pomodoro" && (
                <div className="flex items-center gap-1.5">
                  {[25, 50, 90].map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() =>
                        updateTimerConfig({ pomodoroMinutes: min })
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                        timer.pomodoroMinutes === min
                          ? "bg-indigo-50 dark:bg-indigo-500/20 border-indigo-400 dark:border-indigo-500 text-indigo-700 dark:text-indigo-200 font-semibold"
                          : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {min}m
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Display Gigante */}
            <div className="py-6 text-center space-y-3">
              {activeSubject && (
                <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: activeSubject.color }}
                  />
                  {activeSubject.name}
                </div>
              )}

              <div className="text-6xl sm:text-7xl font-mono font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {formatClock(displaySeconds)}
              </div>

              {timer.mode === "pomodoro" && (
                <div className="max-w-xs mx-auto space-y-1">
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 transition-all"
                      style={{ width: `${pomodoroPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tempo líquido corrido: {formatClock(elapsedSeconds)}
                  </p>
                </div>
              )}
            </div>

            {/* Botões Play / Pause / Reset */}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={toggleTimer}
                className={`px-8 py-3.5 rounded-2xl font-bold text-sm text-white inline-flex items-center gap-2.5 shadow-lg transition cursor-pointer ${
                  timer.isRunning
                    ? "bg-amber-600 hover:bg-amber-500 shadow-amber-600/20"
                    : "bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/25"
                }`}
              >
                {timer.isRunning ? (
                  <>
                    <Pause className="w-5 h-5 fill-current" />
                    Pausar Estudo
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5 fill-current" />
                    {elapsedSeconds > 0 ? "Retomar Estudo" : "Iniciar Estudo"}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={resetTimer}
                disabled={elapsedSeconds === 0 && !timer.isRunning}
                className="p-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-950 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 transition cursor-pointer"
                title="Zerar cronômetro"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Formulário de Vínculo e Encerramento da Sessão */}
          <form
            onSubmit={handleSaveSession}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm dark:shadow-none"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Detalhes & Registro da Sessão
            </h2>

            {savedBanner && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Sessão salva! Ciclo, tópico e estatísticas atualizados.
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Disciplina *
              </label>
              <select
                value={timer.subjectId}
                onChange={(e) =>
                  updateTimerConfig({
                    subjectId: e.target.value,
                    topicId: "",
                    cycleBlockId: "",
                  })
                }
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tópico do Edital (opcional — atualiza progresso e % acertos)
              </label>
              <select
                value={timer.topicId}
                onChange={(e) => updateTimerConfig({ topicId: e.target.value })}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="">Geral da disciplina</option>
                {filteredTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code ? `${t.code} - ` : ""}
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            {matchingBlocks.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Vincular ao Bloco do Ciclo
                </label>
                <select
                  value={timer.cycleBlockId}
                  onChange={(e) => {
                    const blockId = e.target.value;
                    const block = matchingBlocks.find((b) => b.id === blockId);
                    const firstTopicId = block?.topic_ids?.[0] ?? "";
                    updateTimerConfig({
                      cycleBlockId: blockId,
                      ...(firstTopicId ? { topicId: firstTopicId } : {}),
                    });
                  }}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">Não abater do ciclo</option>
                  {matchingBlocks.map((b) => {
                    const topicLabel = (b.topic_ids || [])
                      .map((id) => topicLabelById.get(id))
                      .filter(Boolean)
                      .join(", ");
                    return (
                      <option key={b.id} value={b.id}>
                        Bloco #{b.order_index + 1} ({b.completed_minutes}/
                        {b.target_minutes} min) — {topicLabel || b.focus_hint}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tipo de Estudo
                </label>
                <select
                  value={timer.studyType}
                  onChange={(e) =>
                    updateTimerConfig({
                      studyType: e.target.value as StudyType,
                    })
                  }
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  {STUDY_TYPES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tempo Manual (min, opc.)
                </label>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(e.target.value)}
                  placeholder="Usa cronômetro"
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Questões Resolvidas
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={questionsAttempted}
                  onChange={(e) =>
                    setQuestionsAttempted(Math.max(0, Number(e.target.value)))
                  }
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Questões Certas
                </label>
                <input
                  type="number"
                  min={0}
                  max={questionsAttempted}
                  value={questionsCorrect}
                  onChange={(e) =>
                    setQuestionsCorrect(Math.max(0, Number(e.target.value)))
                  }
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {timer.topicId && (
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-700 dark:text-slate-300">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markTheoryDone}
                    onChange={(e) => setMarkTheoryDone(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-indigo-600"
                  />
                  Marcar Teoria concluída
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markReviewDone}
                    onChange={(e) => setMarkReviewDone(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-indigo-600"
                  />
                  Marcar Revisão concluída
                </label>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Onde parou / Anotações rápidas
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Parei na pág. 42 do PDF / Caderno TEC #3..."
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 py-2.5 text-xs font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Finalizar e Registrar Sessão
            </button>
          </form>
        </div>
      )}

      {/* Histórico Recente de Sessões */}
      {sessions.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm dark:shadow-none">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Últimas Sessões Registradas
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {sessions.slice(0, 8).map((sess) => {
              const sub = subjects.find((s) => s.id === sess.subject_id);
              const tp = topics.find((t) => t.id === sess.topic_id);
              const acc =
                sess.questions_attempted > 0
                  ? Math.round(
                      (sess.questions_correct / sess.questions_attempted) * 100
                    )
                  : null;

              return (
                <div
                  key={sess.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: sub?.color || "#6366f1" }}
                    />
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {sub?.name || "Disciplina"}
                    </span>
                    {tp && (
                      <span className="text-slate-500 dark:text-slate-400 truncate max-w-xs">
                        • {tp.title}
                      </span>
                    )}
                    {sess.notes && (
                      <span className="text-slate-400 dark:text-slate-500 italic truncate max-w-xs">
                        ({sess.notes})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0 text-slate-600 dark:text-slate-300">
                    <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-300">
                      {Math.max(1, Math.round(sess.duration_seconds / 60))} min
                    </span>
                    {acc !== null && (
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium">
                        {sess.questions_correct}/{sess.questions_attempted} (
                        {acc}%)
                      </span>
                    )}
                    <span className="text-slate-400 dark:text-slate-500 text-[11px]">
                      {new Date(sess.studied_at).toLocaleDateString("pt-BR")}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(sess.id)}
                      className="text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      title="Excluir registro"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
