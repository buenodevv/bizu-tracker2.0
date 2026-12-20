"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Brain,
  CheckCircle2,
  Eye,
  Lightbulb,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { createClient } from "@/lib/supabase/client";
import { EmptyExamState } from "@/components/common/EmptyExamState";
import type { ErrorReason, QuestionSummary } from "@/types/database";

const ERROR_REASON_META: Record<
  ErrorReason,
  { label: string; badgeClass: string }
> = {
  theory_gap: {
    label: "Lacuna Teórica",
    badgeClass:
      "bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/35 text-indigo-700 dark:text-indigo-300",
  },
  trap: {
    label: "Pegadinha da Banca",
    badgeClass:
      "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/35 text-amber-800 dark:text-amber-300",
  },
  law_text: {
    label: "Letra de Lei / Prazo",
    badgeClass:
      "bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/35 text-sky-700 dark:text-sky-300",
  },
  jurisprudence: {
    label: "Jurisprudência / Súmula",
    badgeClass:
      "bg-purple-50 dark:bg-purple-500/15 border-purple-200 dark:border-purple-500/35 text-purple-700 dark:text-purple-300",
  },
  attention: {
    label: "Falta de Atenção",
    badgeClass:
      "bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300",
  },
};

function BizuarioContent() {
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);
  const {
    loading,
    activeExam,
    subjects,
    topics,
    summaries,
    flashcards,
    geminiApiKey,
    deepseekApiKey,
    aiProvider,
    refreshData,
  } = useStudy();

  const [filterSubId, setFilterSubId] = useState("all");
  const [filterReason, setFilterReason] = useState("all");
  const [filterStatus, setFilterStatus] = useState<
    "all" | "active" | "mastered"
  >("active");
  const [query, setQuery] = useState("");

  const querySubId = searchParams.get("subjectId") || "";
  const queryTopicId = searchParams.get("topicId") || "";
  const [showForm, setShowForm] = useState<boolean>(() => Boolean(querySubId));
  const [subjectId, setSubjectId] = useState<string>(() => querySubId);
  const [topicId, setTopicId] = useState<string>(() => queryTopicId);
  const [customExamBoard, setCustomExamBoard] = useState<string | null>(null);
  const [questionStatement, setQuestionStatement] = useState("");
  const [errorReason, setErrorReason] = useState<ErrorReason>("theory_gap");
  const [bizuSummary, setBizuSummary] = useState("");
  const [keyRule, setKeyRule] = useState("");
  const [draftCards, setDraftCards] = useState<
    Array<{ front: string; back: string }>
  >([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [cardModalBizu, setCardModalBizu] = useState<QuestionSummary | null>(
    null
  );
  const [quickFront, setQuickFront] = useState("");
  const [quickBack, setQuickBack] = useState("");
  const [savingQuickCard, setSavingQuickCard] = useState(false);

  const effectiveSubjectId =
    (subjectId && subjects.some((s) => s.id === subjectId) ? subjectId : "") ||
    subjects[0]?.id ||
    "";
  const examBoard = customExamBoard ?? (activeExam?.exam_board || "");

  const subjectTopics = useMemo(
    () => topics.filter((t) => t.subject_id === effectiveSubjectId),
    [topics, effectiveSubjectId]
  );

  const filteredSummaries = useMemo(() => {
    return summaries.filter((item) => {
      if (filterSubId !== "all" && item.subject_id !== filterSubId) return false;
      if (filterReason !== "all" && item.error_reason !== filterReason)
        return false;
      if (filterStatus === "active" && item.mastered) return false;
      if (filterStatus === "mastered" && !item.mastered) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hit =
          item.bizu_summary.toLowerCase().includes(q) ||
          item.key_rule.toLowerCase().includes(q) ||
          item.question_statement.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [summaries, filterSubId, filterReason, filterStatus, query]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="text-sm">Carregando seu Bizuário de questões...</p>
      </div>
    );
  }

  if (!activeExam) {
    return <EmptyExamState />;
  }

  async function handleGenerateWithAi() {
    if (!questionStatement.trim()) {
      setAiError(
        "Cole primeiro o enunciado, gabarito comentado ou dúvida da questão."
      );
      return;
    }
    setAiError(null);
    setAiLoading(true);
    try {
      const sub = subjects.find((s) => s.id === effectiveSubjectId);
      const tp = topics.find((t) => t.id === topicId);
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

      const res = await fetch("/api/ai/question-to-bizu", {
        method: "POST",
        headers,
        body: JSON.stringify({
          questionStatement,
          subjectName: sub?.name || "",
          topicTitle: tp?.title || "",
          examBoard,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível gerar Bizu via IA.");
      }

      if (data.bizuSummary) setBizuSummary(data.bizuSummary);
      if (data.keyRule) setKeyRule(data.keyRule);
      if (
        data.errorReason &&
        Object.keys(ERROR_REASON_META).includes(data.errorReason)
      ) {
        setErrorReason(data.errorReason as ErrorReason);
      }
      if (Array.isArray(data.flashcards)) {
        setDraftCards(data.flashcards);
      }
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Erro ao gerar Bizu com IA."
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSaveBizu(e: React.FormEvent) {
    e.preventDefault();
    if (!activeExam || !effectiveSubjectId || !bizuSummary.trim()) return;
    setSaving(true);
    try {
      const { data: created, error } = await supabase
        .from("question_summaries")
        .insert({
          exam_id: activeExam.id,
          subject_id: effectiveSubjectId,
          topic_id: topicId || null,
          exam_board: examBoard.trim(),
          question_statement:
            questionStatement.trim() || "Resumo direto de questão de prova",
          error_reason: errorReason,
          bizu_summary: bizuSummary.trim(),
          key_rule: keyRule.trim(),
        })
        .select("*")
        .single();

      if (error) throw new Error(error.message);

      const validCards = draftCards.filter(
        (c) => c.front.trim() && c.back.trim()
      );
      if (created && validCards.length > 0) {
        await supabase.from("flashcards").insert(
          validCards.map((c) => ({
            exam_id: activeExam.id,
            subject_id: effectiveSubjectId,
            topic_id: topicId || null,
            question_summary_id: created.id,
            front: c.front.trim(),
            back: c.back.trim(),
          }))
        );
      }

      setQuestionStatement("");
      setBizuSummary("");
      setKeyRule("");
      setDraftCards([]);
      setShowForm(false);
      await refreshData();
    } finally {
      setSaving(false);
    }
  }

  async function handleIncrementReview(item: QuestionSummary) {
    await supabase
      .from("question_summaries")
      .update({ review_count: item.review_count + 1 })
      .eq("id", item.id);
    await refreshData();
  }

  async function handleToggleMastered(item: QuestionSummary) {
    await supabase
      .from("question_summaries")
      .update({ mastered: !item.mastered })
      .eq("id", item.id);
    await refreshData();
  }

  async function handleDeleteBizu(id: string) {
    await supabase.from("question_summaries").delete().eq("id", id);
    await refreshData();
  }

  async function handleSaveQuickCard(e: React.FormEvent) {
    e.preventDefault();
    if (!activeExam || !cardModalBizu || !quickFront.trim() || !quickBack.trim())
      return;
    setSavingQuickCard(true);
    try {
      await supabase.from("flashcards").insert({
        exam_id: activeExam.id,
        subject_id: cardModalBizu.subject_id,
        topic_id: cardModalBizu.topic_id,
        question_summary_id: cardModalBizu.id,
        front: quickFront.trim(),
        back: quickBack.trim(),
      });
      setCardModalBizu(null);
      setQuickFront("");
      setQuickBack("");
      await refreshData();
    } finally {
      setSavingQuickCard(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Bizuário — Resumos por Questões & Erros
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Engenharia reversa da banca: transforme cada questão errada em um
            resumo enxuto e flashcards ativos.
          </p>
        </div>

        {subjects.length > 0 && (
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showForm ? "Fechar Formulário" : "Novo Resumo de Questão"}
          </button>
        )}
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center space-y-3 shadow-sm dark:shadow-none">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Cadastre as disciplinas no Edital primeiro para organizar seus Bizus
            por matéria.
          </p>
          <Link
            href="/edital"
            className="inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Ir para o Edital
          </Link>
        </div>
      ) : (
        <>
          {/* Formulário de Criação de Bizu */}
          {showForm && (
            <form
              onSubmit={handleSaveBizu}
              className="rounded-2xl bg-white dark:bg-slate-900/90 border border-indigo-200 dark:border-indigo-500/35 p-6 space-y-4 shadow-lg dark:shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                  Extrair Resumo Acionável de Questão
                </h2>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Disciplina *
                  </label>
                  <select
                    value={effectiveSubjectId}
                    onChange={(e) => {
                      setSubjectId(e.target.value);
                      setTopicId("");
                    }}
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
                    Tópico do Edital
                  </label>
                  <select
                    value={topicId}
                    onChange={(e) => setTopicId(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">Geral da disciplina</option>
                    {subjectTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code ? `${t.code} - ` : ""}
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Banca / Fonte
                  </label>
                  <input
                    type="text"
                    value={examBoard}
                    onChange={(e) => setCustomExamBoard(e.target.value)}
                    placeholder="FGV, Cebraspe, FCC..."
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Questão Errada / Cobrança da Banca
                  </label>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleGenerateWithAi}
                    className="rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-600/20 dark:hover:bg-indigo-600/30 border border-indigo-200 dark:border-indigo-500/40 px-3 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {aiLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    Gerar Bizu + Flashcards com IA
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={questionStatement}
                  onChange={(e) => setQuestionStatement(e.target.value)}
                  placeholder="Cole o enunciado da questão, a assertiva que te derrubou ou o comentário do professor..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 p-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {aiError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {aiError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Diagnóstico do Erro
                  </label>
                  <select
                    value={errorReason}
                    onChange={(e) =>
                      setErrorReason(e.target.value as ErrorReason)
                    }
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {Object.entries(ERROR_REASON_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Gatilho Rápido / Mnemônico / Exceção (1 linha)
                  </label>
                  <input
                    type="text"
                    value={keyRule}
                    onChange={(e) => setKeyRule(e.target.value)}
                    placeholder="Ex: Prazo decadencial de 5 anos salvo comprovada má-fé (Art. 54 Lei 9.784)!"
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Resumo Acionável (Bizu de Prova) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={bizuSummary}
                  onChange={(e) => setBizuSummary(e.target.value)}
                  placeholder="Escreva com suas palavras a regra exata para nunca mais errar essa questão..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 p-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Flashcards vinculados */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    Flashcards Automáticos deste Bizu ({draftCards.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftCards((prev) => [
                        ...prev,
                        { front: "", back: "" },
                      ])
                    }
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 cursor-pointer"
                  >
                    + Adicionar Cartão
                  </button>
                </div>

                {draftCards.map((card, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start"
                  >
                    <input
                      type="text"
                      value={card.front}
                      onChange={(e) =>
                        setDraftCards((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, front: e.target.value } : c
                          )
                        )
                      }
                      placeholder="Frente (Pergunta ativa)"
                      className="sm:col-span-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={card.back}
                      onChange={(e) =>
                        setDraftCards((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, back: e.target.value } : c
                          )
                        )
                      }
                      placeholder="Verso (Resposta curta)"
                      className="sm:col-span-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftCards((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="sm:col-span-1 p-2 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {saving ? "Salvando..." : "Salvar no Bizuário"}
                </button>
              </div>
            </form>
          )}

          {/* Filtros do Caderno de Erros */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Pesquisar regra, súmula ou palavra-chave..."
                className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 pl-10 pr-4 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-sm dark:shadow-none"
              />
            </div>

            <select
              value={filterSubId}
              onChange={(e) => setFilterSubId(e.target.value)}
              className="sm:col-span-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white shadow-sm dark:shadow-none"
            >
              <option value="all">Todas as Disciplinas</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={filterReason}
              onChange={(e) => setFilterReason(e.target.value)}
              className="sm:col-span-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white shadow-sm dark:shadow-none"
            >
              <option value="all">Todas as Causas</option>
              {Object.entries(ERROR_REASON_META).map(([k, m]) => (
                <option key={k} value={k}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(
                  e.target.value as "all" | "active" | "mastered"
                )
              }
              className="sm:col-span-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white shadow-sm dark:shadow-none"
            >
              <option value="active">Em Revisão</option>
              <option value="mastered">Dominados</option>
              <option value="all">Todos</option>
            </select>
          </div>

          {/* Lista de Cards do Bizuário */}
          {filteredSummaries.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center space-y-2 shadow-sm dark:shadow-none">
              <Lightbulb className="w-8 h-8 text-amber-500 dark:text-amber-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Nenhum Bizu encontrado neste filtro
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sempre que errar uma questão relevante na bateria, registre o
                aprendizado aqui para blindar sua revisão de véspera.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSummaries.map((item) => {
                const sub = subjects.find((s) => s.id === item.subject_id);
                const tp = topics.find((t) => t.id === item.topic_id);
                const reasonMeta =
                  ERROR_REASON_META[item.error_reason as ErrorReason] ||
                  ERROR_REASON_META.theory_gap;
                const linkedCardsCount = flashcards.filter(
                  (f) => f.question_summary_id === item.id
                ).length;

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition shadow-sm dark:shadow-none ${
                      item.mastered
                        ? "bg-emerald-50/40 dark:bg-slate-900/40 border-emerald-200 dark:border-emerald-500/30"
                        : "bg-white dark:bg-slate-900/85 border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: sub?.color || "#6366f1" }}
                          />
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {sub?.name || "Disciplina"}
                          </span>
                          {item.exam_board && (
                            <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                              {item.exam_board}
                            </span>
                          )}
                        </div>

                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${reasonMeta.badgeClass}`}
                        >
                          {reasonMeta.label}
                        </span>
                      </div>

                      {tp && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Tópico: {tp.code ? `${tp.code} ` : ""}
                          {tp.title}
                        </p>
                      )}

                      {item.key_rule && (
                        <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                          ⚡ {item.key_rule}
                        </div>
                      )}

                      <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                        {item.bizu_summary}
                      </p>

                      {item.question_statement && (
                        <details className="text-xs text-slate-500 dark:text-slate-400">
                          <summary className="cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 select-none">
                            Ver questão / contexto original
                          </summary>
                          <p className="mt-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-transparent p-2.5 text-slate-700 dark:text-slate-300 whitespace-pre-line">
                            {item.question_statement}
                          </p>
                        </details>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleIncrementReview(item)}
                          className="rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                          title="Registrar leitura rápida deste Bizu"
                        >
                          <Eye className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          Lido {item.review_count}x
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setCardModalBizu(item);
                            setQuickFront(
                              item.key_rule
                                ? `Qual a regra sobre: ${tp?.title || sub?.name || "este ponto"}?`
                                : ""
                            );
                            setQuickBack(item.key_rule || item.bizu_summary);
                          }}
                          className="rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-600/15 dark:hover:bg-indigo-600/25 border border-indigo-200 dark:border-indigo-500/30 px-2.5 py-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Brain className="w-3.5 h-3.5" />+ Flashcard (
                          {linkedCardsCount})
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleMastered(item)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer ${
                            item.mastered
                              ? "bg-emerald-100 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
                              : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {item.mastered ? "Dominado" : "Dominar"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteBizu(item.id)}
                          className="p-1 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modal Rápido: Converter Bizu em Flashcard */}
      {cardModalBizu && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Brain className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                Criar Flashcard deste Bizu
              </h3>
              <button
                type="button"
                onClick={() => setCardModalBizu(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickCard} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Frente (Pergunta) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={quickFront}
                  onChange={(e) => setQuickFront(e.target.value)}
                  placeholder="Pergunta direta que force lembrar a regra..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 p-3 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Verso (Resposta Objetiva) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={quickBack}
                  onChange={(e) => setQuickBack(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 p-3 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCardModalBizu(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingQuickCard}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {savingQuickCard ? "Criando..." : "Adicionar ao Deck SM-2"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BizuarioPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
        </div>
      }
    >
      <BizuarioContent />
    </Suspense>
  );
}
