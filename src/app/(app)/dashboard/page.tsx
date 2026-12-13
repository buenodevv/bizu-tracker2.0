"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Brain,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Lightbulb,
  Loader2,
  Play,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStudy } from "@/context/StudyContext";
import { useTheme } from "@/context/ThemeContext";
import { EmptyExamState } from "@/components/common/EmptyExamState";

function formatHours(seconds: number): string {
  const hours = seconds / 3600;
  if (hours < 1) {
    return `${Math.round(seconds / 60)}m`;
  }
  const h = Math.floor(hours);
  const m = Math.round((seconds % 3600) / 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function DashboardPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";

  const {
    loading,
    clientNow,
    activeExam,
    subjects,
    topics,
    activeCycle,
    cycleBlocks,
    sessions,
    summaries,
    flashcards,
    startBlockTimer,
  } = useStudy();

  const stats = useMemo(() => {
    if (!clientNow) {
      return {
        todaySeconds: 0,
        weekSeconds: 0,
        totalSeconds: 0,
        effectiveAttempted: 0,
        effectiveCorrect: 0,
        accuracy: null,
        netScorePct: null,
        editalCoveragePct: 0,
        theoryCoveragePct: 0,
        dueFlashcards: 0,
        daysUntilExam: null,
      };
    }
    const now = clientNow;
    const todayStr = now.toISOString().slice(0, 10);

    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    startOfWeek.setDate(now.getDate() - diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    let todaySeconds = 0;
    let weekSeconds = 0;
    let totalSeconds = 0;
    let totalAttempted = 0;
    let totalCorrect = 0;

    for (const s of sessions) {
      totalSeconds += s.duration_seconds;
      totalAttempted += s.questions_attempted;
      totalCorrect += s.questions_correct;

      const sDate = new Date(s.studied_at);
      if (s.studied_at.slice(0, 10) === todayStr) {
        todaySeconds += s.duration_seconds;
      }
      if (sDate >= startOfWeek) {
        weekSeconds += s.duration_seconds;
      }
    }

    const topicAttempted = topics.reduce(
      (acc, t) => acc + t.questions_attempted,
      0
    );
    const topicCorrect = topics.reduce((acc, t) => acc + t.questions_correct, 0);
    const effectiveAttempted = Math.max(totalAttempted, topicAttempted);
    const effectiveCorrect =
      effectiveAttempted === topicAttempted ? topicCorrect : totalCorrect;

    const accuracy =
      effectiveAttempted > 0
        ? Math.round((effectiveCorrect / effectiveAttempted) * 100)
        : null;

    const wrongCount = Math.max(0, effectiveAttempted - effectiveCorrect);
    const netScorePct =
      effectiveAttempted > 0
        ? Math.max(
            0,
            Math.round(((effectiveCorrect - wrongCount) / effectiveAttempted) * 100)
          )
        : null;

    const totalCheckpoints = topics.length * 3;
    const doneCheckpoints = topics.reduce(
      (acc, t) =>
        acc +
        (t.theory_done ? 1 : 0) +
        (t.review_done ? 1 : 0) +
        (t.questions_done ? 1 : 0),
      0
    );
    const editalCoveragePct =
      totalCheckpoints > 0
        ? Math.round((doneCheckpoints / totalCheckpoints) * 100)
        : 0;
    const theoryCoveragePct =
      topics.length > 0
        ? Math.round(
            (topics.filter((t) => t.theory_done).length / topics.length) * 100
          )
        : 0;

    const nowIso = now.toISOString();
    const dueFlashcards = flashcards.filter(
      (f) => f.next_review_at <= nowIso
    ).length;

    let daysUntilExam: number | null = null;
    if (activeExam?.exam_date) {
      const target = new Date(activeExam.exam_date + "T23:59:59");
      const diffMs = target.getTime() - now.getTime();
      daysUntilExam = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    }

    return {
      todaySeconds,
      weekSeconds,
      totalSeconds,
      effectiveAttempted,
      effectiveCorrect,
      accuracy,
      netScorePct,
      editalCoveragePct,
      theoryCoveragePct,
      dueFlashcards,
      daysUntilExam,
    };
  }, [clientNow, sessions, topics, flashcards, activeExam]);

  const nextCycleBlock = useMemo(() => {
    if (cycleBlocks.length === 0) return null;
    return (
      cycleBlocks.find((b) => b.completed_minutes < b.target_minutes) ||
      cycleBlocks[0]
    );
  }, [cycleBlocks]);

  const nextBlockSubject = useMemo(
    () => subjects.find((s) => s.id === nextCycleBlock?.subject_id) || null,
    [subjects, nextCycleBlock]
  );

  const last14DaysChart = useMemo(() => {
    if (!clientNow) return [];
    const days: Array<{
      dateKey: string;
      label: string;
      horas: number;
      acertosPct: number | null;
    }> = [];
    const map = new Map<
      string,
      { sec: number; attempted: number; correct: number }
    >();

    for (let i = 13; i >= 0; i--) {
      const d = new Date(clientNow.getTime());
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      map.set(key, { sec: 0, attempted: 0, correct: 0 });
      days.push({
        dateKey: key,
        label: `${String(d.getDate()).padStart(2, "0")}/${String(
          d.getMonth() + 1
        ).padStart(2, "0")}`,
        horas: 0,
        acertosPct: null,
      });
    }

    for (const s of sessions) {
      const key = s.studied_at.slice(0, 10);
      const bucket = map.get(key);
      if (bucket) {
        bucket.sec += s.duration_seconds;
        bucket.attempted += s.questions_attempted;
        bucket.correct += s.questions_correct;
      }
    }

    return days.map((item) => {
      const b = map.get(item.dateKey)!;
      return {
        ...item,
        horas: Number((b.sec / 3600).toFixed(2)),
        acertosPct:
          b.attempted > 0 ? Math.round((b.correct / b.attempted) * 100) : null,
      };
    });
  }, [clientNow, sessions]);

  const heatmap28Days = useMemo(() => {
    if (!clientNow) return { cells: [], streak: 0 };
    const map = new Map<string, number>();
    for (const s of sessions) {
      const key = s.studied_at.slice(0, 10);
      map.set(key, (map.get(key) || 0) + s.duration_seconds);
    }

    const cells: Array<{ key: string; label: string; minutes: number }> = [];
    let streak = 0;
    let countingStreak = true;

    for (let i = 0; i < 28; i++) {
      const d = new Date(clientNow.getTime());
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const minutes = Math.round((map.get(key) || 0) / 60);
      if (countingStreak) {
        if (minutes > 0) {
          streak += 1;
        } else if (i > 0) {
          countingStreak = false;
        }
      }
      cells.unshift({
        key,
        label: d.toLocaleDateString("pt-BR"),
        minutes,
      });
    }

    return { cells, streak };
  }, [clientNow, sessions]);

  const priorityMatrix = useMemo(() => {
    return subjects
      .map((sub) => {
        const subSessions = sessions.filter((s) => s.subject_id === sub.id);
        const subTopics = topics.filter((t) => t.subject_id === sub.id);

        const sessAttempted = subSessions.reduce(
          (a, b) => a + b.questions_attempted,
          0
        );
        const sessCorrect = subSessions.reduce(
          (a, b) => a + b.questions_correct,
          0
        );
        const topAttempted = subTopics.reduce(
          (a, b) => a + b.questions_attempted,
          0
        );
        const topCorrect = subTopics.reduce(
          (a, b) => a + b.questions_correct,
          0
        );

        const attempted = Math.max(sessAttempted, topAttempted);
        const correct = attempted === topAttempted ? topCorrect : sessCorrect;
        const accuracy =
          attempted > 0 ? Math.round((correct / attempted) * 100) : null;

        const estimatedErrorRate =
          accuracy !== null
            ? 100 - accuracy
            : (6 - sub.proficiency_level) * 16;

        const examPointsWeight = Number(sub.weight) * sub.questions_count;
        const opportunityScore = Number(
          ((examPointsWeight * Math.max(10, estimatedErrorRate)) / 100).toFixed(
            1
          )
        );

        const hoursStudied = Number(
          (
            subSessions.reduce((a, b) => a + b.duration_seconds, 0) / 3600
          ).toFixed(1)
        );

        return {
          id: sub.id,
          name: sub.name,
          color: sub.color,
          weight: Number(sub.weight),
          questionsCount: sub.questions_count,
          attempted,
          accuracy,
          hoursStudied,
          opportunityScore,
        };
      })
      .sort((a, b) => b.opportunityScore - a.opportunityScore);
  }, [subjects, sessions, topics]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="text-sm">Sincronizando seu painel de aprovação...</p>
      </div>
    );
  }

  if (!activeExam) {
    return <EmptyExamState />;
  }

  const weeklyGoalHours =
    activeCycle?.weekly_hours_goal || activeExam.weekly_hours_goal || 20;
  const weeklyProgressPct = Math.min(
    100,
    Math.round((stats.weekSeconds / 3600 / weeklyGoalHours) * 100)
  );

  const gridStroke = isLight ? "#e2e8f0" : "#1e293b";
  const axisStroke = isLight ? "#cbd5e1" : "#334155";
  const tickColor = isLight ? "#475569" : "#94a3b8";
  const labelTickColor = isLight ? "#1e293b" : "#e2e8f0";
  const tooltipStyle = {
    backgroundColor: isLight ? "#ffffff" : "#0f172a",
    borderColor: isLight ? "#cbd5e1" : "#334155",
    color: isLight ? "#0f172a" : "#f8fafc",
    borderRadius: "12px",
    fontSize: "12px",
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho Estratégico */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Painel Estratégico
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Visão consolidada de horas líquidas, rendimento em questões e pontos
            prioritários do edital.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stats.daysUntilExam !== null && (
            <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-500/30 px-3.5 py-2 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                Faltam {stats.daysUntilExam} dias para a prova
              </span>
            </div>
          )}
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-500/30 px-3.5 py-2 flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span className="text-xs font-semibold text-amber-800 dark:text-amber-200">
              {heatmap28Days.streak}{" "}
              {heatmap28Days.streak === 1 ? "dia seguido" : "dias seguidos"}
            </span>
          </div>
        </div>
      </div>

      {/* KPIs Principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Horas Líquidas (Semana)
            </span>
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {formatHours(stats.weekSeconds)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Meta: {weeklyGoalHours}h ({weeklyProgressPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all"
              style={{ width: `${weeklyProgressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Hoje:{" "}
            <strong className="text-slate-800 dark:text-slate-200">
              {formatHours(stats.todaySeconds)}
            </strong>{" "}
            • Total acumulado:{" "}
            <strong className="text-slate-800 dark:text-slate-200">
              {formatHours(stats.totalSeconds)}
            </strong>
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Desempenho em Questões
            </span>
            <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.accuracy !== null ? `${stats.accuracy}%` : "—"}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {stats.effectiveCorrect}/{stats.effectiveAttempted} certas
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                (stats.accuracy ?? 0) >= 80
                  ? "bg-emerald-500"
                  : (stats.accuracy ?? 0) >= 65
                    ? "bg-amber-500"
                    : "bg-rose-500"
              }`}
              style={{ width: `${stats.accuracy ?? 0}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {activeExam.scoring_system === "right_minus_wrong" ? (
              <>
                Líquido Cebraspe:{" "}
                <strong className="text-amber-700 dark:text-amber-300">
                  {stats.netScorePct !== null ? `${stats.netScorePct}%` : "—"}
                </strong>
              </>
            ) : (
              <>
                Bizus de erro salvos:{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {summaries.length}
                </strong>
              </>
            )}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Edital Verticalizado
            </span>
            <BookOpenCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.editalCoveragePct}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {topics.length} tópicos em {subjects.length} matérias
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-500 rounded-full transition-all"
              style={{ width: `${stats.editalCoveragePct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Teoria concluída:{" "}
            <strong className="text-slate-800 dark:text-slate-200">
              {stats.theoryCoveragePct}%
            </strong>{" "}
            dos tópicos
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between shadow-sm dark:shadow-none">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Revisão Ativa (SM-2)
              </span>
              <Brain className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">
                {stats.dueFlashcards}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                de {flashcards.length} flashcards
              </span>
            </div>
          </div>

          <Link
            href="/flashcards"
            className="mt-3 inline-flex items-center justify-between rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-200 dark:border-amber-500/30 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300 transition"
          >
            <span>
              {stats.dueFlashcards > 0
                ? "Revisar cartões vencidos"
                : "Abrir deck de flashcards"}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Ação Imediata do Ciclo + Constância 28 dias */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-slate-50 dark:from-indigo-950/75 dark:via-slate-900 dark:to-slate-900 border border-indigo-200 dark:border-indigo-500/30 p-6 flex flex-col justify-between gap-4 shadow-sm dark:shadow-none">
          {nextCycleBlock && nextBlockSubject ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                    Próximo Bloco do Ciclo • Rodada #
                    {activeCycle?.current_round || 1}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: nextBlockSubject.color }}
                    />
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {nextBlockSubject.name}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Foco sugerido:{" "}
                    <strong>
                      {nextCycleBlock.focus_hint || "Teoria + Questões"}
                    </strong>{" "}
                    • Restam{" "}
                    <strong>
                      {Math.max(
                        0,
                        nextCycleBlock.target_minutes -
                          nextCycleBlock.completed_minutes
                      )}{" "}
                      min
                    </strong>{" "}
                    de {nextCycleBlock.target_minutes} min
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    startBlockTimer({
                      subjectId: nextBlockSubject.id,
                      cycleBlockId: nextCycleBlock.id,
                      studyType: nextCycleBlock.focus_hint
                        .toLowerCase()
                        .includes("quest")
                        ? "questions"
                        : "theory",
                    });
                    router.push("/cronometro");
                  }}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white inline-flex items-center gap-2 shadow-lg shadow-indigo-600/25 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Iniciar Bloco Agora
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Progresso deste bloco</span>
                  <span>
                    {nextCycleBlock.completed_minutes}/
                    {nextCycleBlock.target_minutes} min
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (nextCycleBlock.completed_minutes /
                            nextCycleBlock.target_minutes) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 my-auto">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Seu Ciclo de Estudos ainda não foi gerado
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Cadastre as disciplinas no Edital e gere automaticamente um
                  ciclo proporcional ao peso e dificuldade de cada matéria.
                </p>
              </div>
              <Link
                href={subjects.length > 0 ? "/ciclo" : "/edital"}
                className="shrink-0 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-2"
              >
                <span>
                  {subjects.length > 0
                    ? "Gerar Ciclo Agora"
                    : "Cadastrar Disciplinas"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Heatmap 28 dias */}
        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Constância (28 dias)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Cada bloco representa 1 dia de estudo líquido
              </p>
            </div>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {heatmap28Days.cells.map((cell) => {
              let bg =
                "bg-slate-100 border-slate-200 dark:bg-slate-800/80 dark:border-slate-800";
              if (cell.minutes >= 180)
                bg =
                  "bg-emerald-500 border-emerald-600 dark:bg-emerald-500 dark:border-emerald-400";
              else if (cell.minutes >= 90)
                bg =
                  "bg-emerald-400 border-emerald-500 dark:bg-emerald-600/80 dark:border-emerald-500/60";
              else if (cell.minutes >= 30)
                bg =
                  "bg-emerald-200 border-emerald-300 dark:bg-emerald-800/80 dark:border-emerald-700";
              else if (cell.minutes > 0)
                bg =
                  "bg-emerald-100 border-emerald-200 dark:bg-emerald-950 dark:border-emerald-800";

              return (
                <div
                  key={cell.key}
                  title={`${cell.label}: ${cell.minutes} min estudados`}
                  className={`h-6 rounded-md border ${bg} transition`}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-3">
            <span>Menos</span>
            <div className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-200 dark:bg-slate-800" />
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 dark:bg-emerald-950" />
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-300 dark:bg-emerald-700" />
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            </div>
            <span>3h+ / dia</span>
          </div>
        </div>
      </div>

      {/* Gráficos: Evolução 14 dias & Matriz Onde Ganhar Pontos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Evolução (Últimos 14 Dias)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Horas líquidas diárias (barras) e % de acerto em questões
                (linha)
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={last14DaysChart}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={{ stroke: axisStroke }}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={{ stroke: axisStroke }}
                  unit="h"
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  tick={{ fill: "#059669", fontSize: 11 }}
                  axisLine={{ stroke: axisStroke }}
                  unit="%"
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  yAxisId="left"
                  dataKey="horas"
                  name="Horas Líquidas"
                  fill="#6366f1"
                  radius={[6, 6, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="acertosPct"
                  name="% Acertos"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  connectNulls
                  dot={{ r: 3, fill: "#10b981" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Matriz Estratégica Onde Ganhar Pontos */}
        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                Matriz de Prioridade: Onde Ganhar Pontos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cruza (Peso × Nº Questões) com sua taxa de erro/dificuldade
                atual
              </p>
            </div>
            <Link
              href="/bizuario"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 inline-flex items-center gap-1"
            >
              <Lightbulb className="w-3.5 h-3.5" /> Bizuário
            </Link>
          </div>

          {priorityMatrix.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Cadastre disciplinas no Edital para visualizar a matriz de
              prioridade.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={priorityMatrix.slice(0, 6)}
                    layout="vertical"
                    margin={{ left: 8, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis
                      type="number"
                      tick={{ fill: tickColor, fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={125}
                      tick={{ fill: labelTickColor, fontSize: 11 }}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar
                      dataKey="opportunityScore"
                      name="Pontos em Risco / Prioridade"
                      fill="#f59e0b"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                {priorityMatrix.slice(0, 4).map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-amber-600 dark:text-amber-400">
                        #{idx + 1}
                      </span>
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-slate-800 dark:text-slate-200 font-medium truncate">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        Peso {item.weight} • {item.questionsCount}q
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {item.accuracy !== null
                          ? `${item.accuracy}% acerto`
                          : `${item.hoursStudied}h`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
