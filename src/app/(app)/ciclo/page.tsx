"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Eraser,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { createClient } from "@/lib/supabase/client";
import { EmptyExamState } from "@/components/common/EmptyExamState";
import {
  assignTopicsByRound,
  generateStudyCycle,
} from "@/lib/cycle-generator";

function friendlyCycleError(message: string): string {
  if (
    /topic_ids/i.test(message) ||
    /schema cache/i.test(message) ||
    /column .* does not exist/i.test(message)
  ) {
    return "A coluna de tópicos do ciclo ainda não existe no banco. Execute no SQL Editor do Supabase o conteúdo de supabase/migrations/002_cycle_block_topics.sql e tente novamente.";
  }
  return message;
}

export default function CicloPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const {
    loading,
    activeExam,
    subjects,
    topics,
    sessions,
    activeCycle,
    cycleBlocks,
    refreshData,
    startBlockTimer,
  } = useStudy();

  const [customWeeklyHours, setCustomWeeklyHours] = useState<number | null>(
    null
  );
  const [customBlockMinutes, setCustomBlockMinutes] = useState<number | null>(
    null
  );
  const [showGenerator, setShowGenerator] = useState(false);
  const [savingCycle, setSavingCycle] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [manualSubId, setManualSubId] = useState("");
  const [manualMin, setManualMin] = useState(60);
  const [manualTopicId, setManualTopicId] = useState("");

  const weeklyHours =
    customWeeklyHours ??
    (Number(activeCycle?.weekly_hours_goal || activeExam?.weekly_hours_goal) ||
      20);
  const blockMinutes =
    customBlockMinutes ?? (activeCycle?.block_duration_minutes || 60);
  const effectiveManualSubId = manualSubId || subjects[0]?.id || "";

  const topicById = useMemo(() => {
    const map = new Map<string, (typeof topics)[number]>();
    for (const topic of topics) map.set(topic.id, topic);
    return map;
  }, [topics]);

  const topicsBySubject = useMemo(() => {
    const map: Record<string, Array<{ id: string }>> = {};
    for (const topic of topics) {
      const list = map[topic.subject_id];
      if (list) list.push({ id: topic.id });
      else map[topic.subject_id] = [{ id: topic.id }];
    }
    return map;
  }, [topics]);

  const manualSubjectTopics = useMemo(
    () => topics.filter((t) => t.subject_id === effectiveManualSubId),
    [topics, effectiveManualSubId]
  );

  const subjectInputs = useMemo(() => {
    return subjects.map((sub) => {
      const subSessions = sessions.filter((s) => s.subject_id === sub.id);
      const subTopics = topics.filter((t) => t.subject_id === sub.id);

      const sAtt = subSessions.reduce((a, b) => a + b.questions_attempted, 0);
      const sCor = subSessions.reduce((a, b) => a + b.questions_correct, 0);
      const tAtt = subTopics.reduce((a, b) => a + b.questions_attempted, 0);
      const tCor = subTopics.reduce((a, b) => a + b.questions_correct, 0);

      const att = Math.max(sAtt, tAtt);
      const cor = att === tAtt ? tCor : sCor;
      const accuracyRate = att >= 5 ? Math.round((cor / att) * 100) : null;

      return {
        id: sub.id,
        name: sub.name,
        weight: Number(sub.weight),
        questionsCount: sub.questions_count,
        proficiencyLevel: sub.proficiency_level,
        accuracyRate,
        topics: subTopics,
      };
    });
  }, [subjects, sessions, topics]);

  const previewCycle = useMemo(() => {
    return generateStudyCycle(subjectInputs, {
      weeklyHoursGoal: weeklyHours,
      blockDurationMinutes: blockMinutes,
    });
  }, [subjectInputs, weeklyHours, blockMinutes]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="text-sm">Carregando seu ciclo de estudos...</p>
      </div>
    );
  }

  if (!activeExam) {
    return <EmptyExamState />;
  }

  async function handleGenerateAndSaveCycle() {
    if (!activeExam || previewCycle.blocks.length === 0) return;
    setSavingCycle(true);
    setSaveError(null);
    try {
      let cycleId = activeCycle?.id;
      if (cycleId) {
        const { error: updateError } = await supabase
          .from("study_cycles")
          .update({
            weekly_hours_goal: weeklyHours,
            block_duration_minutes: blockMinutes,
            current_round: 1,
          })
          .eq("id", cycleId);
        if (updateError) throw new Error(updateError.message);

        const { error: deleteError } = await supabase
          .from("cycle_blocks")
          .delete()
          .eq("cycle_id", cycleId);
        if (deleteError) throw new Error(deleteError.message);
      } else {
        const { data: newCycle, error: createError } = await supabase
          .from("study_cycles")
          .insert({
            exam_id: activeExam.id,
            name: `Ciclo Ponderado (${weeklyHours}h/sem)`,
            weekly_hours_goal: weeklyHours,
            block_duration_minutes: blockMinutes,
            current_round: 1,
          })
          .select("*")
          .single();
        if (createError || !newCycle) {
          throw new Error(createError?.message || "Erro ao criar o ciclo.");
        }
        cycleId = newCycle.id;
      }

      if (cycleId) {
        const { error: insertError } = await supabase
          .from("cycle_blocks")
          .insert(
            previewCycle.blocks.map((b) => ({
              cycle_id: cycleId!,
              subject_id: b.subjectId,
              order_index: b.orderIndex,
              target_minutes: b.targetMinutes,
              focus_hint: b.focusHint,
              topic_ids: b.topicIds,
            }))
          );
        if (insertError) throw new Error(insertError.message);
      }

      setShowGenerator(false);
      await refreshData();
    } catch (err) {
      setSaveError(
        friendlyCycleError(
          err instanceof Error ? err.message : "Erro ao salvar o ciclo."
        )
      );
    } finally {
      setSavingCycle(false);
    }
  }

  async function handleCompleteBlockManually(
    blockId: string,
    target: number,
    current: number
  ) {
    const newCompleted = current >= target ? 0 : target;
    await supabase
      .from("cycle_blocks")
      .update({ completed_minutes: newCompleted })
      .eq("id", blockId);
    await refreshData();
  }

  async function handleMoveBlock(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= cycleBlocks.length) return;
    const blockA = cycleBlocks[index];
    const blockB = cycleBlocks[targetIndex];

    await Promise.all([
      supabase
        .from("cycle_blocks")
        .update({ order_index: targetIndex })
        .eq("id", blockA.id),
      supabase
        .from("cycle_blocks")
        .update({ order_index: index })
        .eq("id", blockB.id),
    ]);
    await refreshData();
  }

  async function handleDeleteBlock(blockId: string) {
    await supabase.from("cycle_blocks").delete().eq("id", blockId);
    await refreshData();
  }

  async function handleAddManualBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCycle || !effectiveManualSubId) return;
    await supabase.from("cycle_blocks").insert({
      cycle_id: activeCycle.id,
      subject_id: effectiveManualSubId,
      order_index: cycleBlocks.length,
      target_minutes: Math.max(15, Number(manualMin) || 60),
      focus_hint: "Bloco Personalizado",
      topic_ids: manualTopicId ? [manualTopicId] : [],
    });
    setManualTopicId("");
    await refreshData();
  }

  async function handleAdvanceRound() {
    if (!activeCycle) return;
    setSaveError(null);
    const nextRound = activeCycle.current_round + 1;
    // Avança a fila de tópicos de cada disciplina para a próxima rodada.
    const assignments = assignTopicsByRound(
      cycleBlocks.map((b) => ({ subjectId: b.subject_id })),
      topicsBySubject,
      nextRound - 1
    );

    const { error: roundError } = await supabase
      .from("study_cycles")
      .update({ current_round: nextRound })
      .eq("id", activeCycle.id);
    if (roundError) {
      setSaveError(friendlyCycleError(roundError.message));
      return;
    }

    const { error: resetError } = await supabase
      .from("cycle_blocks")
      .update({ completed_minutes: 0 })
      .eq("cycle_id", activeCycle.id);
    if (resetError) {
      setSaveError(friendlyCycleError(resetError.message));
      return;
    }

    const results = await Promise.all(
      cycleBlocks.map((block, index) =>
        supabase
          .from("cycle_blocks")
          .update({ topic_ids: assignments[index] ?? [] })
          .eq("id", block.id)
      )
    );
    const topicError = results.find((r) => r.error)?.error;
    if (topicError) setSaveError(friendlyCycleError(topicError.message));

    await refreshData();
  }

  async function handleResetCycle() {
    if (!activeCycle) return;
    const confirmed = window.confirm(
      "Zerar todo o progresso deste ciclo? Os minutos concluídos de todos os blocos voltarão a zero, a fila de tópicos volta ao início e a rodada será reiniciada em #1. O histórico de sessões de estudo é preservado."
    );
    if (!confirmed) return;
    setSaveError(null);
    const firstRoundAssignments = assignTopicsByRound(
      cycleBlocks.map((b) => ({ subjectId: b.subject_id })),
      topicsBySubject,
      0
    );

    const { error: roundError } = await supabase
      .from("study_cycles")
      .update({ current_round: 1 })
      .eq("id", activeCycle.id);
    if (roundError) {
      setSaveError(friendlyCycleError(roundError.message));
      return;
    }

    const { error: resetError } = await supabase
      .from("cycle_blocks")
      .update({ completed_minutes: 0 })
      .eq("cycle_id", activeCycle.id);
    if (resetError) {
      setSaveError(friendlyCycleError(resetError.message));
      return;
    }

    const results = await Promise.all(
      cycleBlocks.map((block, index) =>
        supabase
          .from("cycle_blocks")
          .update({ topic_ids: firstRoundAssignments[index] ?? [] })
          .eq("id", block.id)
      )
    );
    const topicError = results.find((r) => r.error)?.error;
    if (topicError) setSaveError(friendlyCycleError(topicError.message));

    await refreshData();
  }

  const totalTargetMin = cycleBlocks.reduce(
    (a, b) => a + b.target_minutes,
    0
  );
  const totalDoneMin = cycleBlocks.reduce(
    (a, b) => a + Math.min(b.target_minutes, b.completed_minutes),
    0
  );
  const roundPct =
    totalTargetMin > 0 ? Math.round((totalDoneMin / totalTargetMin) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Ciclo de Estudos Inteligente
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Cada bloco aponta para um tópico do edital. Ao concluir a rodada,
            avance para a próxima: a fila de tópicos de cada matéria segue em
            sequência, sem rigidez de horários.
          </p>
        </div>

        {subjects.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGenerator((prev) => !prev)}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {activeCycle
                ? "Recalcular Ciclo pelo Edital"
                : "Gerar Ciclo Automático"}
            </button>

            {activeCycle && cycleBlocks.length > 0 && (
              <button
                type="button"
                onClick={handleAdvanceRound}
                title="Zera os minutos da rodada e avança a fila de tópicos de cada matéria"
                className="rounded-xl bg-white hover:bg-emerald-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-emerald-300 dark:border-emerald-500/40 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-2 shadow-sm dark:shadow-none cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Iniciar Rodada #{activeCycle.current_round + 1}
              </button>
            )}

            {activeCycle && cycleBlocks.length > 0 && (
              <button
                type="button"
                onClick={handleResetCycle}
                className="rounded-xl bg-white hover:bg-rose-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-rose-300 dark:border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-2 shadow-sm dark:shadow-none cursor-pointer"
              >
                <Eraser className="w-4 h-4" />
                Zerar Ciclo
              </button>
            )}
          </div>
        )}
      </div>

      {saveError && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3 text-xs text-rose-700 dark:text-rose-300">
          {saveError}
        </div>
      )}

      {subjects.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center space-y-3 shadow-sm dark:shadow-none">
          <RefreshCw className="w-9 h-9 text-indigo-600 dark:text-indigo-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Cadastre as disciplinas do seu edital primeiro
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            O gerador de ciclos calcula automaticamente a carga ideal cruzando o
            peso na prova, número de questões e sua facilidade/dificuldade em
            cada matéria.
          </p>
          <Link
            href="/edital"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
          >
            Ir para o Edital Verticalizado
          </Link>
        </div>
      ) : (
        <>
          {/* Painel Gerador Proporcional */}
          {(showGenerator || !activeCycle || cycleBlocks.length === 0) && (
            <div className="rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-slate-50 dark:from-indigo-950/60 dark:via-slate-900 dark:to-slate-900 border border-indigo-200 dark:border-indigo-500/30 p-6 space-y-5 shadow-sm dark:shadow-none">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    Calculadora Automática de Ciclo por Peso & Desempenho
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Matérias de maior peso e menor taxa de acerto ganham mais
                    blocos e são intercaladas para evitar fadiga mental. Os
                    tópicos de cada matéria entram na fila em sequência e
                    avançam a cada rodada.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Carga Horária por Rodada / Semana (horas líquidas)
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={70}
                    value={weeklyHours}
                    onChange={(e) =>
                      setCustomWeeklyHours(Number(e.target.value))
                    }
                    className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Duração Padrão de Cada Bloco
                  </label>
                  <select
                    value={blockMinutes}
                    onChange={(e) =>
                      setCustomBlockMinutes(Number(e.target.value))
                    }
                    className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value={45}>45 minutos (blocos ágeis)</option>
                    <option value={50}>50 minutos (padrão Pomodoro)</option>
                    <option value={60}>60 minutos (1h equilibrada)</option>
                    <option value={90}>90 minutos (imersão profunda)</option>
                  </select>
                </div>
              </div>

              {/* Prévia da Distribuição */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Distribuição Calculada ({previewCycle.blocks.length} blocos •{" "}
                  {(previewCycle.totalMinutes / 60).toFixed(1)}h totais):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {previewCycle.allocations.map((alloc) => {
                    const sub = subjects.find((s) => s.id === alloc.subjectId);
                    return (
                      <div
                        key={alloc.subjectId}
                        className="rounded-xl bg-white dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: sub?.color || "#6366f1" }}
                          />
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {alloc.subjectName}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 font-mono shrink-0">
                          {alloc.blocksCount}x ({alloc.sharePercentage}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Prévia da fila de tópicos por bloco */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Fila de Tópicos por Bloco (rodada #1):
                </span>
                <div className="max-h-56 overflow-y-auto rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {previewCycle.blocks.map((b, i) => {
                    const tp = b.topicIds[0]
                      ? topicById.get(b.topicIds[0])
                      : undefined;
                    return (
                      <div
                        key={i}
                        className="flex items-start gap-2 px-3 py-1.5 text-xs"
                      >
                        <span className="w-5 shrink-0 font-mono text-slate-400">
                          {i + 1}.
                        </span>
                        <span className="w-36 shrink-0 truncate font-semibold text-slate-700 dark:text-slate-200">
                          {b.subjectName}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
                          {tp
                            ? `${tp.code ? `${tp.code} - ` : ""}${tp.title}`
                            : "Sem tópico cadastrado"}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {previewCycle.blocks.every((b) => b.topicIds.length === 0) && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Nenhum tópico cadastrado ainda. Cadastre os tópicos no
                    Edital Verticalizado para distribuí-los nos blocos.
                  </p>
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ao aplicar, a fila de blocos é recriada e a rodada volta para
                  #1. Use &quot;Iniciar Rodada&quot; para avançar a fila de
                  tópicos sem recalcular.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                {activeCycle && cycleBlocks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowGenerator(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="button"
                  disabled={savingCycle}
                  onClick={handleGenerateAndSaveCycle}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 px-5 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                >
                  {savingCycle ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  Aplicar Este Ciclo Agora
                </button>
              </div>
            </div>
          )}

          {/* Fila da Rodada Atual */}
          {activeCycle && cycleBlocks.length > 0 && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm dark:shadow-none">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                      Rodada #{activeCycle.current_round} em andamento
                    </span>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Progresso da Rodada: {roundPct}%
                    </h3>
                  </div>
                  <span className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                    {(totalDoneMin / 60).toFixed(1)}h /{" "}
                    {(totalTargetMin / 60).toFixed(1)}h concluídas
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all"
                    style={{ width: `${roundPct}%` }}
                  />
                </div>
              </div>

              {/* Cards dos Blocos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cycleBlocks.map((block, idx) => {
                  const sub = subjects.find((s) => s.id === block.subject_id);
                  const isDone = block.completed_minutes >= block.target_minutes;
                  const pct = Math.min(
                    100,
                    Math.round(
                      (block.completed_minutes / block.target_minutes) * 100
                    )
                  );
                  const blockTopics = (block.topic_ids || []).flatMap(
                    (topicId) => {
                      const tp = topicById.get(topicId);
                      return tp ? [tp] : [];
                    }
                  );

                  return (
                    <div
                      key={block.id}
                      className={`rounded-2xl border p-4 transition flex flex-col justify-between gap-3 shadow-sm dark:shadow-none ${
                        isDone
                          ? "bg-emerald-50/40 dark:bg-slate-900/40 border-emerald-200 dark:border-emerald-500/30 opacity-85"
                          : "bg-white dark:bg-slate-900/85 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="h-7 w-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                            style={{
                              backgroundColor: sub?.color || "#6366f1",
                            }}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {sub?.name || "Disciplina"}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {block.focus_hint || "Teoria + Questões"}
                            </p>
                            {blockTopics.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {blockTopics.map((tp) => {
                                  const topicDone =
                                    tp.theory_done &&
                                    tp.review_done &&
                                    tp.questions_done;
                                  return (
                                    <span
                                      key={tp.id}
                                      title={tp.title}
                                      className={`inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${
                                        topicDone
                                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                                          : "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300"
                                      }`}
                                    >
                                      {tp.code ? (
                                        <span className="font-mono">
                                          {tp.code}
                                        </span>
                                      ) : null}
                                      <span className="truncate">
                                        {tp.title}
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMoveBlock(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                            title="Subir na fila"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveBlock(idx, 1)}
                            disabled={idx === cycleBlocks.length - 1}
                            className="p-1 rounded text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                            title="Descer na fila"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBlock(block.id)}
                            className="p-1 rounded text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            title="Remover bloco"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span>
                            {block.completed_minutes} / {block.target_minutes}{" "}
                            min
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isDone ? "bg-emerald-500" : "bg-indigo-500"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleCompleteBlockManually(
                              block.id,
                              block.target_minutes,
                              block.completed_minutes
                            )
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer ${
                            isDone
                              ? "bg-emerald-100 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
                              : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {isDone ? "Concluído" : "Marcar Feito"}
                        </button>

                        {!isDone && sub && (
                          <button
                            type="button"
                            onClick={() => {
                              const pendingTopic = blockTopics.find(
                                (tp) =>
                                  !(
                                    tp.theory_done &&
                                    tp.review_done &&
                                    tp.questions_done
                                  )
                              );
                              startBlockTimer({
                                subjectId: sub.id,
                                topicId: (pendingTopic ?? blockTopics[0])?.id,
                                cycleBlockId: block.id,
                                studyType: block.focus_hint
                                  .toLowerCase()
                                  .includes("quest")
                                  ? "questions"
                                  : "theory",
                              });
                              router.push("/cronometro");
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            Cronometrar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Adicionar Bloco Extra Manual */}
              <form
                onSubmit={handleAddManualBlock}
                className="rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shadow-sm dark:shadow-none"
              >
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  + Bloco Extra:
                </span>
                <select
                  value={effectiveManualSubId}
                  onChange={(e) => {
                    setManualSubId(e.target.value);
                    setManualTopicId("");
                  }}
                  className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={manualTopicId}
                  onChange={(e) => setManualTopicId(e.target.value)}
                  title="Tópico do edital para este bloco (opcional)"
                  className="flex-1 min-w-0 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">Sem tópico específico</option>
                  {manualSubjectTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code ? `${t.code} - ` : ""}
                      {t.title}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={15}
                  max={240}
                  value={manualMin}
                  onChange={(e) => setManualMin(Number(e.target.value))}
                  className="w-24 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  min
                </span>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-200/80 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar à Fila
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
