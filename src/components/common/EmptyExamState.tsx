"use client";

import React, { useState } from "react";
import { Loader2, Plus, Rocket, Sparkles } from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import type { ScoringSystem } from "@/types/database";

export function EmptyExamState() {
  const { createExam, createStarterExamTemplate } = useStudy();
  const [title, setTitle] = useState("");
  const [examBoard, setExamBoard] = useState("Cebraspe");
  const [position, setPosition] = useState("");
  const [examDate, setExamDate] = useState("");
  const [scoringSystem, setScoringSystem] =
    useState<ScoringSystem>("multiple_choice");
  const [weeklyGoal, setWeeklyGoal] = useState(20);
  const [submitting, setSubmitting] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await createExam({
        title: title.trim(),
        examBoard: examBoard.trim(),
        position: position.trim(),
        examDate: examDate || null,
        scoringSystem,
        weeklyHoursGoal: Number(weeklyGoal) || 20,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemo() {
    setLoadingDemo(true);
    try {
      await createStarterExamTemplate();
    } finally {
      setLoadingDemo(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto py-6 space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-slate-50 dark:from-indigo-950/70 dark:via-slate-900 dark:to-slate-950 border border-indigo-200 dark:border-indigo-500/30 p-6 sm:p-8 shadow-lg dark:shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-2">
              <Rocket className="w-3.5 h-3.5" /> Primeiros Passos
            </span>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Configure seu Concurso Alvo
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Cadastre o seu edital do zero ou carregue um edital modelo já
              verticalizado com ciclo, Bizuário e flashcards para experimentar.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingDemo}
            onClick={handleDemo}
            className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer"
          >
            {loadingDemo ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Carregar Edital Modelo (1 clique)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nome do Concurso *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Polícia Federal, TSE Unificado, SEFAZ, INSS..."
                className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Banca Examinadora
              </label>
              <input
                type="text"
                value={examBoard}
                onChange={(e) => setExamBoard(e.target.value)}
                placeholder="Cebraspe, FGV, FCC..."
                className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Cargo Pretendido
              </label>
              <input
                type="text"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="Ex: Auditor / Analista / Agente"
                className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Data Prevista da Prova (opcional)
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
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
                className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Regra de Pontuação da Banca
              </label>
              <select
                value={scoringSystem}
                onChange={(e) =>
                  setScoringSystem(e.target.value as ScoringSystem)
                }
                className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="multiple_choice">
                  Múltipla Escolha Tradicional (FGV, FCC, Vunesp, Cesgranrio)
                </option>
                <option value="right_minus_wrong">
                  Certo ou Errado — 1 Errada anula 1 Certa (estilo Cebraspe)
                </option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-6 py-2.5 text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            Criar Meu Concurso Alvo
          </button>
        </form>
      </div>
    </div>
  );
}
