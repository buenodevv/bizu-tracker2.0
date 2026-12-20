"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Loader2,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { createClient } from "@/lib/supabase/client";
import { EmptyExamState } from "@/components/common/EmptyExamState";
import { parseTopicsFromRawText } from "@/lib/edital-text-parser";

const SUBJECT_COLORS = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#0ea5e9",
  "#8b5cf6",
  "#14b8a6",
  "#f97316",
];

interface ImportedPreviewSubject {
  name: string;
  weight: number;
  questionsCount: number;
  topics: Array<{ code: string; title: string }>;
}

export default function EditalPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const {
    loading,
    activeExam,
    subjects,
    topics,
    geminiApiKey,
    deepseekApiKey,
    aiProvider,
    refreshData,
    startBlockTimer,
  } = useStudy();

  const [searchQuery, setSearchQuery] = useState("");
  const [onlyPending, setOnlyPending] = useState(false);
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});

  // New subject form
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [subName, setSubName] = useState("");
  const [subWeight, setSubWeight] = useState(1);
  const [subQuestions, setSubQuestions] = useState(10);
  const [subProficiency, setSubProficiency] = useState(2);
  const [subColor, setSubColor] = useState(SUBJECT_COLORS[0]);
  const [savingSubject, setSavingSubject] = useState(false);

  // Quick topic input per subject
  const [newTopicInputs, setNewTopicInputs] = useState<Record<string, string>>(
    {}
  );

  // Hybrid AI / Raw Text Verticalizer Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [rawEditalText, setRawEditalText] = useState("");
  const [targetSubjectName, setTargetSubjectName] = useState("");
  const [parsingAi, setParsingAi] = useState(false);
  const [previewSubjects, setPreviewSubjects] = useState<
    ImportedPreviewSubject[]
  >([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [savingImport, setSavingImport] = useState(false);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="text-sm">Carregando edital verticalizado...</p>
      </div>
    );
  }

  if (!activeExam) {
    return <EmptyExamState />;
  }

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!activeExam || !subName.trim()) return;
    setSavingSubject(true);
    try {
      await supabase.from("subjects").insert({
        exam_id: activeExam.id,
        name: subName.trim(),
        weight: Number(subWeight) || 1,
        questions_count: Number(subQuestions) || 10,
        proficiency_level: Number(subProficiency) || 2,
        color: subColor,
        order_index: subjects.length,
      });
      setSubName("");
      setSubColor(
        SUBJECT_COLORS[(subjects.length + 1) % SUBJECT_COLORS.length]
      );
      setShowSubjectModal(false);
      await refreshData();
    } finally {
      setSavingSubject(false);
    }
  }

  async function handleUpdateSubjectMeta(
    subjectId: string,
    patch: {
      weight?: number;
      questions_count?: number;
      proficiency_level?: number;
    }
  ) {
    await supabase.from("subjects").update(patch).eq("id", subjectId);
    await refreshData();
  }

  async function handleDeleteSubject(subjectId: string) {
    await supabase.from("subjects").delete().eq("id", subjectId);
    await refreshData();
  }

  async function handleAddSingleTopic(subjectId: string) {
    const text = (newTopicInputs[subjectId] || "").trim();
    if (!text) return;
    const subTopics = topics.filter((t) => t.subject_id === subjectId);
    const parsed = parseTopicsFromRawText(text);
    const rows = parsed.map((item, idx) => ({
      subject_id: subjectId,
      code:
        parsed.length === 1 && item.code === "1" && !/^\d/.test(text)
          ? String(subTopics.length + 1)
          : item.code,
      title: item.title,
      order_index: subTopics.length + idx,
    }));

    await supabase.from("topics").insert(rows);
    setNewTopicInputs((prev) => ({ ...prev, [subjectId]: "" }));
    await refreshData();
  }

  async function handleToggleTopicCheck(
    topicId: string,
    field: "theory_done" | "review_done" | "questions_done",
    currentValue: boolean
  ) {
    const patch =
      field === "theory_done"
        ? { theory_done: !currentValue }
        : field === "review_done"
          ? { review_done: !currentValue }
          : { questions_done: !currentValue };
    await supabase.from("topics").update(patch).eq("id", topicId);
    await refreshData();
  }

  async function handleDeleteTopic(topicId: string) {
    await supabase.from("topics").delete().eq("id", topicId);
    await refreshData();
  }

  function handleLocalParse() {
    setImportError(null);
    const parsedTopics = parseTopicsFromRawText(rawEditalText);
    if (parsedTopics.length === 0) {
      setImportError("Cole ao menos uma linha de conteúdo do edital.");
      return;
    }
    setPreviewSubjects([
      {
        name: targetSubjectName.trim() || "Nova Disciplina",
        weight: 1,
        questionsCount: 10,
        topics: parsedTopics,
      },
    ]);
  }

  async function handleAiParse() {
    setImportError(null);
    if (!rawEditalText.trim()) {
      setImportError("Cole o texto do conteúdo programático do edital.");
      return;
    }
    setParsingAi(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-ai-provider": aiProvider,
      };
      if (geminiApiKey) {
        headers["x-gemini-api-key"] = geminiApiKey;
      }
      if (deepseekApiKey) {
        headers["x-deepseek-api-key"] = deepseekApiKey;
      }

      const res = await fetch("/api/ai/parse-edital", {
        method: "POST",
        headers,
        body: JSON.stringify({
          rawText: rawEditalText,
          subjectName: targetSubjectName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao verticalizar edital.");
      }

      setPreviewSubjects(data.subjects || []);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Erro ao processar texto."
      );
    } finally {
      setParsingAi(false);
    }
  }

  async function handleConfirmImport() {
    if (!activeExam || previewSubjects.length === 0) return;
    setSavingImport(true);
    try {
      for (let i = 0; i < previewSubjects.length; i++) {
        const item = previewSubjects[i];
        const existing = subjects.find(
          (s) => s.name.toLowerCase() === item.name.trim().toLowerCase()
        );

        let subjectId = existing?.id;
        if (!subjectId) {
          const { data: createdSub } = await supabase
            .from("subjects")
            .insert({
              exam_id: activeExam.id,
              name: item.name.trim(),
              weight: Number(item.weight) || 1,
              questions_count: Number(item.questionsCount) || 10,
              proficiency_level: 2,
              color:
                SUBJECT_COLORS[(subjects.length + i) % SUBJECT_COLORS.length],
              order_index: subjects.length + i,
            })
            .select("*")
            .single();
          subjectId = createdSub?.id;
        }

        if (subjectId && item.topics.length > 0) {
          const existingCount = topics.filter(
            (t) => t.subject_id === subjectId
          ).length;
          await supabase.from("topics").insert(
            item.topics.map((tp, idx) => ({
              subject_id: subjectId!,
              code: tp.code || String(existingCount + idx + 1),
              title: tp.title,
              order_index: existingCount + idx,
            }))
          );
        }
      }

      setRawEditalText("");
      setTargetSubjectName("");
      setPreviewSubjects([]);
      setShowImportModal(false);
      await refreshData();
    } finally {
      setSavingImport(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Edital Verticalizado
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Controle cirúrgico de Teoria, Revisão, Questões e Pesos por
            disciplina de{" "}
            <strong className="text-slate-800 dark:text-slate-200">
              {activeExam.title}
            </strong>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="rounded-xl bg-white hover:bg-indigo-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-indigo-200 dark:border-indigo-500/40 px-4 py-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-2 shadow-sm dark:shadow-none cursor-pointer"
          >
            <Wand2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Verticalizar Edital (Texto / IA)
          </button>
          <button
            type="button"
            onClick={() => setShowSubjectModal(true)}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nova Disciplina
          </button>
        </div>
      </div>

      {/* Barra de Busca e Filtro */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar tópico ou lei no edital (ex: Licitações, Crase, Art. 5º)..."
            className="w-full rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 shadow-sm dark:shadow-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyPending((prev) => !prev)}
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold border transition cursor-pointer shadow-sm dark:shadow-none ${
            onlyPending
              ? "bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300"
              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          {onlyPending ? "Mostrando Pendentes" : "Filtrar Não Concluídos"}
        </button>
      </div>

      {/* Lista de Disciplinas e Tópicos */}
      {subjects.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900/60 border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center space-y-4 shadow-sm dark:shadow-none">
          <FileText className="w-10 h-10 text-indigo-600 dark:text-indigo-400 mx-auto" />
          <div className="max-w-md mx-auto">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Nenhuma disciplina cadastrada neste edital
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Cole o conteúdo programático do PDF do seu concurso para
              verticalizar automaticamente ou adicione suas disciplinas
              manualmente.
            </p>
          </div>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" /> Verticalizar Texto do Edital
            </button>
            <button
              type="button"
              onClick={() => setShowSubjectModal(true)}
              className="rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              + Adicionar Manualmente
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {subjects.map((sub) => {
            const subTopics = topics.filter((t) => t.subject_id === sub.id);
            const filteredTopics = subTopics.filter((t) => {
              const matchesSearch =
                !searchQuery.trim() ||
                t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                sub.name.toLowerCase().includes(searchQuery.toLowerCase());
              const matchesPending =
                !onlyPending ||
                !(t.theory_done && t.review_done && t.questions_done);
              return matchesSearch && matchesPending;
            });

            if (searchQuery.trim() && filteredTopics.length === 0) {
              return null;
            }

            const totalChecks = subTopics.length * 3;
            const completedChecks = subTopics.reduce(
              (acc, t) =>
                acc +
                (t.theory_done ? 1 : 0) +
                (t.review_done ? 1 : 0) +
                (t.questions_done ? 1 : 0),
              0
            );
            const progressPct =
              totalChecks > 0
                ? Math.round((completedChecks / totalChecks) * 100)
                : 0;

            const isCollapsed = Boolean(collapsedMap[sub.id]);

            return (
              <div
                key={sub.id}
                className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm dark:shadow-none"
              >
                {/* Header Disciplina */}
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/70">
                  <div className="flex items-start sm:items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedMap((prev) => ({
                          ...prev,
                          [sub.id]: !prev[sub.id],
                        }))
                      }
                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer mt-0.5 sm:mt-0"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                    <span
                      className="h-4 w-4 rounded-full shrink-0 mt-1 sm:mt-0"
                      style={{ backgroundColor: sub.color }}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                          {sub.name}
                        </h2>
                        <span className="rounded-full bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          {progressPct}% concluído ({subTopics.length} tópicos)
                        </span>
                      </div>
                      <div className="mt-2 w-48 sm:w-64 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${progressPct}%`,
                            backgroundColor: sub.color,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Controles rápidos de Peso, Questões e Domínio */}
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <label className="flex items-center gap-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-slate-500 dark:text-slate-400">
                      <span>Peso:</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="10"
                        defaultValue={sub.weight}
                        onBlur={(e) =>
                          handleUpdateSubjectMeta(sub.id, {
                            weight: Math.max(0.5, Number(e.target.value) || 1),
                          })
                        }
                        className="w-11 bg-transparent font-semibold text-slate-900 dark:text-white focus:outline-none text-right"
                      />
                    </label>

                    <label className="flex items-center gap-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-slate-500 dark:text-slate-400">
                      <span>Questões:</span>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        defaultValue={sub.questions_count}
                        onBlur={(e) =>
                          handleUpdateSubjectMeta(sub.id, {
                            questions_count: Math.max(
                              1,
                              Number(e.target.value) || 10
                            ),
                          })
                        }
                        className="w-11 bg-transparent font-semibold text-slate-900 dark:text-white focus:outline-none text-right"
                      />
                    </label>

                    <label className="flex items-center gap-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-slate-500 dark:text-slate-400">
                      <span>Domínio:</span>
                      <select
                        value={sub.proficiency_level}
                        onChange={(e) =>
                          handleUpdateSubjectMeta(sub.id, {
                            proficiency_level: Number(e.target.value),
                          })
                        }
                        className="bg-slate-50 dark:bg-slate-950 font-semibold text-indigo-600 dark:text-indigo-300 focus:outline-none"
                      >
                        <option value={1}>1 - Iniciante</option>
                        <option value={2}>2 - Básico</option>
                        <option value={3}>3 - Intermediário</option>
                        <option value={4}>4 - Avançado</option>
                        <option value={5}>5 - Dominada</option>
                      </select>
                    </label>

                    <button
                      type="button"
                      onClick={() => handleDeleteSubject(sub.id)}
                      title="Excluir disciplina"
                      className="p-2 rounded-xl text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Tabela de Tópicos Verticalizados */}
                {!isCollapsed && (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {filteredTopics.map((topic) => {
                      const topicAcc =
                        topic.questions_attempted > 0
                          ? Math.round(
                              (topic.questions_correct /
                                topic.questions_attempted) *
                                100
                            )
                          : null;

                      return (
                        <div
                          key={topic.id}
                          className="px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-950/40 transition"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            {topic.code && (
                              <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
                                {topic.code}
                              </span>
                            )}
                            <span className="text-sm text-slate-800 dark:text-slate-200 leading-snug">
                              {topic.title}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {topicAcc !== null && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                                  topicAcc >= 80
                                    ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                                    : topicAcc >= 65
                                      ? "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300"
                                      : "bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300"
                                }`}
                              >
                                {topicAcc}% ({topic.questions_correct}/
                                {topic.questions_attempted})
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                handleToggleTopicCheck(
                                  topic.id,
                                  "theory_done",
                                  topic.theory_done
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                topic.theory_done
                                  ? "bg-indigo-100 dark:bg-indigo-600/25 border-indigo-300 dark:border-indigo-500/50 text-indigo-800 dark:text-indigo-200"
                                  : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                              }`}
                            >
                              Teoria
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleToggleTopicCheck(
                                  topic.id,
                                  "review_done",
                                  topic.review_done
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                topic.review_done
                                  ? "bg-amber-100 dark:bg-amber-500/20 border-amber-300 dark:border-amber-500/50 text-amber-800 dark:text-amber-200"
                                  : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                              }`}
                            >
                              Revisão
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleToggleTopicCheck(
                                  topic.id,
                                  "questions_done",
                                  topic.questions_done
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                topic.questions_done
                                  ? "bg-emerald-100 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-200"
                                  : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                              }`}
                            >
                              Questões
                            </button>

                            <button
                              type="button"
                              title="Cronometrar estudo deste tópico"
                              onClick={() => {
                                startBlockTimer({
                                  subjectId: sub.id,
                                  topicId: topic.id,
                                  studyType: topic.theory_done
                                    ? "questions"
                                    : "theory",
                                });
                                router.push("/cronometro");
                              }}
                              className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-600 hover:text-white transition cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              title="Remover tópico"
                              onClick={() => handleDeleteTopic(topic.id)}
                              className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Input Rápido para Novo Tópico */}
                    <div className="px-4 sm:px-6 py-3 bg-slate-50/70 dark:bg-slate-950/40 flex items-center gap-2">
                      <input
                        type="text"
                        value={newTopicInputs[sub.id] || ""}
                        onChange={(e) =>
                          setNewTopicInputs((prev) => ({
                            ...prev,
                            [sub.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleAddSingleTopic(sub.id);
                          }
                        }}
                        placeholder={`+ Adicionar tópico em ${sub.name} (aceita vários separados por ";")...`}
                        className="flex-1 bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none py-1"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSingleTopic(sub.id)}
                        className="rounded-lg bg-slate-200/80 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        Adicionar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Nova Disciplina */}
      {showSubjectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Nova Disciplina
              </h2>
              <button
                type="button"
                onClick={() => setShowSubjectModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nome da Disciplina *
                </label>
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Ex: Direito Constitucional, Contabilidade..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Peso na Prova
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="10"
                    value={subWeight}
                    onChange={(e) => setSubWeight(Number(e.target.value))}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nº Questões Previstas
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={subQuestions}
                    onChange={(e) => setSubQuestions(Number(e.target.value))}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Seu Nível Atual na Matéria
                </label>
                <select
                  value={subProficiency}
                  onChange={(e) => setSubProficiency(Number(e.target.value))}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value={1}>1 - Nunca estudei / Muita dificuldade</option>
                  <option value={2}>2 - Base inicial</option>
                  <option value={3}>3 - Intermediário (~70% acertos)</option>
                  <option value={4}>4 - Avançado (~80%+ acertos)</option>
                  <option value={5}>5 - Matéria dominada (manutenção)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Cor de Identificação
                </label>
                <div className="flex items-center gap-2">
                  {SUBJECT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSubColor(c)}
                      className={`h-7 w-7 rounded-full border-2 transition cursor-pointer ${
                        subColor === c
                          ? "border-slate-900 dark:border-white scale-110"
                          : "border-transparent opacity-75"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSubjectModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSubject}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {savingSubject ? "Salvando..." : "Salvar Disciplina"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Verticalizador Híbrido de Edital */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wand2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  Verticalizador de Conteúdo Programático
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cole o texto copiado do PDF do edital (funciona via Parser
                  Local instantâneo ou com IA{" "}
                  {aiProvider === "deepseek" ? "DeepSeek" : "Gemini"} para
                  múltiplas matérias).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nome da Disciplina (opcional se o texto já tiver várias
                disciplinas e você usar IA)
              </label>
              <input
                type="text"
                value={targetSubjectName}
                onChange={(e) => setTargetSubjectName(e.target.value)}
                placeholder="Ex: Direito Administrativo"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Texto Bruto do Edital
              </label>
              <textarea
                rows={6}
                value={rawEditalText}
                onChange={(e) => setRawEditalText(e.target.value)}
                placeholder={
                  "Exemplo:\n1. Estado, Governo e Administração Pública. 2. Direito Administrativo: conceito, fontes e princípios. 3. Ato administrativo: conceito, requisitos, atributos, classificação e espécies..."
                }
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 p-3.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {importError && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3 text-xs text-rose-700 dark:text-rose-300">
                {importError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLocalParse}
                className="rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
              >
                Separar Tópicos Localmente (Instantâneo)
              </button>
              <button
                type="button"
                disabled={parsingAi}
                onClick={handleAiParse}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                {parsingAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                Estruturar com IA {aiProvider === "deepseek" ? "DeepSeek" : "Gemini"}
              </button>
            </div>

            {previewSubjects.length > 0 && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-3 max-h-64 overflow-y-auto">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Pré-visualização ({previewSubjects.length}{" "}
                  {previewSubjects.length === 1 ? "disciplina" : "disciplinas"}):
                </p>
                {previewSubjects.map((ps, idx) => (
                  <div key={idx} className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      {ps.name} ({ps.topics.length} tópicos)
                    </h4>
                    <ul className="space-y-1 pl-2">
                      {ps.topics.map((tp, tIdx) => (
                        <li
                          key={tIdx}
                          className="text-xs text-slate-700 dark:text-slate-300"
                        >
                          <span className="text-indigo-600 dark:text-indigo-400 font-mono mr-1.5">
                            {tp.code}
                          </span>
                          {tp.title}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Fechar
              </button>
              {previewSubjects.length > 0 && (
                <button
                  type="button"
                  disabled={savingImport}
                  onClick={handleConfirmImport}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {savingImport
                    ? "Importando para o Edital..."
                    : "Confirmar e Salvar no Edital"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
