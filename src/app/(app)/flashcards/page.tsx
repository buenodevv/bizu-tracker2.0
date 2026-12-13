"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Brain,
  CheckCircle2,
  Eye,
  Lightbulb,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { createClient } from "@/lib/supabase/client";
import { EmptyExamState } from "@/components/common/EmptyExamState";
import {
  calculateNextReview,
  previewRatingIntervals,
  type ReviewRating,
} from "@/lib/spaced-repetition";

export default function FlashcardsPage() {
  const supabase = useMemo(() => createClient(), []);
  const {
    loading,
    clientNow,
    activeExam,
    subjects,
    topics,
    summaries,
    flashcards,
    refreshData,
  } = useStudy();

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [revealed, setRevealed] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewedTodayCount, setReviewedTodayCount] = useState(0);
  const [viewTab, setViewTab] = useState<"review" | "manage">("review");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newSubId, setNewSubId] = useState("");
  const [newTopicId, setNewTopicId] = useState("");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [creating, setCreating] = useState(false);

  const effectiveNewSubId = newSubId || subjects[0]?.id || "";

  const deckCards = useMemo(() => {
    if (selectedSubjectId === "all") return flashcards;
    return flashcards.filter((f) => f.subject_id === selectedSubjectId);
  }, [flashcards, selectedSubjectId]);

  const dueCards = useMemo(() => {
    if (!clientNow) return [];
    const nowIso = clientNow.toISOString();
    return deckCards.filter((f) => f.next_review_at <= nowIso);
  }, [deckCards, clientNow]);

  const currentCard = dueCards[0] || null;

  const intervalPreviews = useMemo(() => {
    if (!currentCard || !clientNow) return null;
    return previewRatingIntervals(
      {
        easeFactor: Number(currentCard.ease_factor),
        intervalDays: currentCard.interval_days,
        repetitions: currentCard.repetitions,
      },
      clientNow
    );
  }, [currentCard, clientNow]);

  const handleRateCard = useCallback(
    async (rating: ReviewRating) => {
      if (!currentCard || submittingReview) return;
      setSubmittingReview(true);
      try {
        const scheduled = calculateNextReview(
          {
            easeFactor: Number(currentCard.ease_factor),
            intervalDays: currentCard.interval_days,
            repetitions: currentCard.repetitions,
          },
          rating
        );

        await supabase
          .from("flashcards")
          .update({
            ease_factor: scheduled.easeFactor,
            interval_days: scheduled.intervalDays,
            repetitions: scheduled.repetitions,
            next_review_at: scheduled.nextReviewAt,
            last_reviewed_at: new Date().toISOString(),
            last_rating: rating,
          })
          .eq("id", currentCard.id);

        setRevealed(false);
        setReviewedTodayCount((c) => c + 1);
        await refreshData();
      } finally {
        setSubmittingReview(false);
      }
    },
    [currentCard, submittingReview, supabase, refreshData]
  );

  useEffect(() => {
    if (viewTab !== "review" || showCreateModal || !currentCard) return;

    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.code === "Space") {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (revealed && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        void handleRateCard(Number(e.key) as ReviewRating);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewTab, showCreateModal, currentCard, revealed, handleRateCard]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="text-sm">Preparando fila de repetição espaçada...</p>
      </div>
    );
  }

  if (!activeExam) {
    return <EmptyExamState />;
  }

  async function handleCreateFlashcard(e: React.FormEvent) {
    e.preventDefault();
    if (!activeExam || !effectiveNewSubId || !front.trim() || !back.trim())
      return;
    setCreating(true);
    try {
      await supabase.from("flashcards").insert({
        exam_id: activeExam.id,
        subject_id: effectiveNewSubId,
        topic_id: newTopicId || null,
        front: front.trim(),
        back: back.trim(),
      });
      setFront("");
      setBack("");
      setShowCreateModal(false);
      await refreshData();
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteCard(id: string) {
    await supabase.from("flashcards").delete().eq("id", id);
    await refreshData();
  }

  const cardSubject = subjects.find((s) => s.id === currentCard?.subject_id);
  const cardTopic = topics.find((t) => t.id === currentCard?.topic_id);
  const originBizu = summaries.find(
    (b) => b.id === currentCard?.question_summary_id
  );

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Flashcards (Repetição Espaçada SM-2)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Memorização ativa de prazos, súmulas, fórmulas e Bizus extraídos das
            questões erradas.
          </p>
        </div>

        {subjects.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none">
              <button
                type="button"
                onClick={() => setViewTab("review")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  viewTab === "review"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Estudar ({dueCards.length})
              </button>
              <button
                type="button"
                onClick={() => setViewTab("manage")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  viewTab === "manage"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Todos ({deckCards.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo Flashcard
            </button>
          </div>
        )}
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-slate-800 p-10 text-center space-y-3 shadow-sm dark:shadow-none">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Cadastre as disciplinas no Edital primeiro para criar seus decks.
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
          {/* Seletor de Deck por Disciplina + Resumo */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 shadow-sm dark:shadow-none">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedSubjectId("all");
                  setRevealed(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  selectedSubjectId === "all"
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Todos os Decks ({flashcards.length})
              </button>
              {subjects.map((sub) => {
                const nowIso = clientNow ? clientNow.toISOString() : "";
                const dueInSub = nowIso
                  ? flashcards.filter(
                      (f) => f.subject_id === sub.id && f.next_review_at <= nowIso
                    ).length
                  : 0;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubjectId(sub.id);
                      setRevealed(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border inline-flex items-center gap-2 transition cursor-pointer ${
                      selectedSubjectId === sub.id
                        ? "bg-indigo-50 dark:bg-slate-800 border-indigo-400 dark:border-indigo-500 text-indigo-800 dark:text-white"
                        : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: sub.color }}
                    />
                    <span>{sub.name}</span>
                    {dueInSub > 0 && (
                      <span className="rounded-full bg-amber-100 dark:bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                        {dueInSub}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              Revisados nesta sessão:{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {reviewedTodayCount}
              </strong>
            </div>
          </div>

          {viewTab === "review" ? (
            currentCard && intervalPreviews ? (
              <div className="max-w-2xl mx-auto space-y-4">
                {/* Arena do Cartão */}
                <div className="rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-xl dark:shadow-2xl min-h-[320px] flex flex-col justify-between gap-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: cardSubject?.color || "#6366f1",
                        }}
                      />
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {cardSubject?.name}
                      </span>
                      {cardTopic && (
                        <span className="text-slate-500 dark:text-slate-400">
                          • {cardTopic.title}
                        </span>
                      )}
                    </div>

                    <span className="rounded-full bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                      Restam {dueCards.length} para hoje
                    </span>
                  </div>

                  {/* Frente */}
                  <div className="my-auto space-y-6">
                    <div className="space-y-2">
                      <span className="text-[11px] uppercase tracking-wider font-semibold text-indigo-600 dark:text-indigo-400">
                        Pergunta
                      </span>
                      <p className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-relaxed">
                        {currentCard.front}
                      </p>
                    </div>

                    {revealed && (
                      <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <span className="text-[11px] uppercase tracking-wider font-semibold text-emerald-600 dark:text-emerald-400">
                          Resposta / Gabarito
                        </span>
                        <p className="text-base sm:text-lg text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                          {currentCard.back}
                        </p>

                        {originBizu && originBizu.key_rule && (
                          <div className="mt-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                            <Lightbulb className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                            <span>
                              <strong>Bizu de origem:</strong>{" "}
                              {originBizu.key_rule}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Ação: Virar ou Avaliar */}
                  {!revealed ? (
                    <button
                      type="button"
                      onClick={() => setRevealed(true)}
                      className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-500 py-3.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      Mostrar Resposta (Espaço)
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        disabled={submittingReview}
                        onClick={() => handleRateCard(1)}
                        className="rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 border border-rose-200 dark:border-rose-500/40 py-2.5 px-3 flex flex-col items-center cursor-pointer"
                      >
                        <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
                          1 • Errei
                        </span>
                        <span className="text-[11px] text-rose-600 dark:text-rose-200/80 font-mono">
                          {intervalPreviews[1]}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={submittingReview}
                        onClick={() => handleRateCard(2)}
                        className="rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-200 dark:border-amber-500/40 py-2.5 px-3 flex flex-col items-center cursor-pointer"
                      >
                        <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                          2 • Difícil
                        </span>
                        <span className="text-[11px] text-amber-700 dark:text-amber-200/80 font-mono">
                          {intervalPreviews[2]}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={submittingReview}
                        onClick={() => handleRateCard(3)}
                        className="rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 border border-emerald-200 dark:border-emerald-500/40 py-2.5 px-3 flex flex-col items-center cursor-pointer"
                      >
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          3 • Bom
                        </span>
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-200/80 font-mono">
                          {intervalPreviews[3]}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={submittingReview}
                        onClick={() => handleRateCard(4)}
                        className="rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/40 py-2.5 px-3 flex flex-col items-center cursor-pointer"
                      >
                        <span className="text-xs font-bold text-sky-700 dark:text-sky-300">
                          4 • Fácil
                        </span>
                        <span className="text-[11px] text-sky-600 dark:text-sky-200/80 font-mono">
                          {intervalPreviews[4]}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-center text-[11px] text-slate-500">
                  Dica no PC: pressione{" "}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Espaço
                  </kbd>{" "}
                  para revelar e as teclas{" "}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    1
                  </kbd>{" "}
                  a{" "}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    4
                  </kbd>{" "}
                  para agendar a próxima revisão.
                </p>
              </div>
            ) : (
              <div className="max-w-xl mx-auto rounded-3xl bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-4 shadow-sm dark:shadow-none">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 dark:text-emerald-400 mx-auto" />
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Fila em dia! Zero cartões vencidos agora.
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {deckCards.length === 0
                      ? "Crie seu primeiro flashcard aqui ou gere automaticamente a partir de questões erradas no Bizuário."
                      : `Todos os ${deckCards.length} cartões deste deck já estão agendados para as próximas revisões ideais.`}
                  </p>
                </div>
                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(true)}
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    + Criar Flashcard
                  </button>
                  <Link
                    href="/bizuario"
                    className="rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Ir ao Bizuário
                  </Link>
                </div>
              </div>
            )
          ) : (
            /* Aba Gerenciar Todos os Cartões */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {deckCards.map((card) => {
                const sub = subjects.find((s) => s.id === card.subject_id);
                return (
                  <div
                    key={card.id}
                    className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 shadow-sm dark:shadow-none"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-indigo-600 dark:text-indigo-300">
                          {sub?.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          Próx:{" "}
                          {new Date(card.next_review_at).toLocaleDateString(
                            "pt-BR"
                          )}{" "}
                          (EF {Number(card.ease_factor).toFixed(2)})
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {card.front}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800/80 pt-2">
                        {card.back}
                      </p>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleDeleteCard(card.id)}
                        className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modal Criar Flashcard Manual */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Brain className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Novo Flashcard
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateFlashcard} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Disciplina *
                </label>
                <select
                  value={effectiveNewSubId}
                  onChange={(e) => {
                    setNewSubId(e.target.value);
                    setNewTopicId("");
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
                  Tópico do Edital (opcional)
                </label>
                <select
                  value={newTopicId}
                  onChange={(e) => setNewTopicId(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">Geral</option>
                  {topics
                    .filter((t) => t.subject_id === effectiveNewSubId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code ? `${t.code} - ` : ""}
                        {t.title}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Frente (Pergunta Ativa) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={front}
                  onChange={(e) => setFront(e.target.value)}
                  placeholder="Ex: Qual o prazo para impetrar Mandado de Segurança?"
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 p-3 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Verso (Resposta Direta) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={back}
                  onChange={(e) => setBack(e.target.value)}
                  placeholder="Ex: 120 dias contados da ciência do ato impugnado (prazo decadencial, não se suspende nem interrompe)."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 p-3 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {creating ? "Salvando..." : "Salvar Flashcard"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
