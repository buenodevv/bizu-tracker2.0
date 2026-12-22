export interface TopicCycleInput {
  id: string;
  code?: string;
  title?: string;
}

export interface SubjectCycleInput {
  id: string;
  name: string;
  weight: number; // Peso no edital (ex: 1, 2, 3)
  questionsCount: number; // Nº de questões previstas na prova
  proficiencyLevel: number; // 1 (Muito difícil / Iniciante) a 5 (Dominada)
  accuracyRate?: number | null; // 0..100 caso já tenha histórico de questões
  topics?: TopicCycleInput[]; // Tópicos do edital, na ordem (verticalizado)
}

export interface CycleGeneratorOptions {
  weeklyHoursGoal: number;
  blockDurationMinutes: number; // ex: 50, 60, 90
  minBlocksPerSubject?: number;
  /** Índice da rodada (0 = primeira rodada) para rotacionar a fila de tópicos. */
  roundIndex?: number;
}

export interface GeneratedCycleBlock {
  subjectId: string;
  subjectName: string;
  orderIndex: number;
  targetMinutes: number;
  focusHint: string;
  /** Tópicos do edital atribuídos a este bloco (normalmente um por bloco). */
  topicIds: string[];
}

export interface SubjectAllocationSummary {
  subjectId: string;
  subjectName: string;
  relevanceScore: number;
  sharePercentage: number;
  totalMinutes: number;
  blocksCount: number;
}

export interface GeneratedCycleResult {
  blocks: GeneratedCycleBlock[];
  allocations: SubjectAllocationSummary[];
  totalMinutes: number;
}

/**
 * Calcula o fator de necessidade de estudo combinando domínio subjetivo (1-5)
 * e taxa real de acertos em questões (quando disponível).
 */
export function computeNeedFactor(
  proficiencyLevel: number,
  accuracyRate?: number | null
): number {
  const clampedProf = Math.min(5, Math.max(1, proficiencyLevel));
  // Nível 1 -> 1.8x | Nível 2 -> 1.45x | Nível 3 -> 1.1x | Nível 4 -> 0.8x | Nível 5 -> 0.55x
  const proficiencyFactor = 2.15 - clampedProf * 0.32;

  if (accuracyRate === undefined || accuracyRate === null || Number.isNaN(accuracyRate)) {
    return Number(proficiencyFactor.toFixed(3));
  }

  const clampedAcc = Math.min(100, Math.max(0, accuracyRate));
  // Se acerta 40% -> erro 60% -> fator alto (~1.6); se acerta 90% -> erro 10% -> fator menor (~0.7)
  const accuracyFactor = 0.55 + ((100 - clampedAcc) / 100) * 1.45;
  return Number((proficiencyFactor * 0.45 + accuracyFactor * 0.55).toFixed(3));
}

function pickFocusHint(
  proficiencyLevel: number,
  blockSequenceForSubject: number,
  accuracyRate?: number | null
): string {
  const effectiveLowMastery =
    proficiencyLevel <= 2 || (accuracyRate !== null && accuracyRate !== undefined && accuracyRate < 65);

  if (effectiveLowMastery) {
    return blockSequenceForSubject % 2 === 0
      ? "Teoria + Fixação"
      : "Questões Comentadas + Bizuário";
  }
  if (proficiencyLevel >= 4 && (accuracyRate == null || accuracyRate >= 80)) {
    return "Revisão Rápida + Bateria de Banca";
  }
  return blockSequenceForSubject % 2 === 0
    ? "Bateria de Questões + Revisão"
    : "Teoria Direcionada + Questões";
}

/**
 * Distribui os tópicos de cada disciplina entre os blocos de uma rodada.
 *
 * Cada bloco recebe exatamente um tópico quando a disciplina possui tópicos
 * cadastrados. A fila é circular e avança conforme a rodada:
 *   - rodada 1 (roundIndex 0): tópicos 0..B-1
 *   - rodada 2 (roundIndex 1): tópicos B..2B-1
 *   - ... dando a volta ao chegar ao final da lista.
 * onde B é o número de blocos da disciplina na rodada.
 */
export function assignTopicsByRound(
  blocks: ReadonlyArray<{ subjectId: string }>,
  topicsBySubject: Record<string, ReadonlyArray<{ id: string }>>,
  roundIndex = 0
): string[][] {
  const totals: Record<string, number> = {};
  for (const block of blocks) {
    totals[block.subjectId] = (totals[block.subjectId] ?? 0) + 1;
  }

  const seen: Record<string, number> = {};
  return blocks.map((block) => {
    const list = topicsBySubject[block.subjectId] ?? [];
    const occurrence = seen[block.subjectId] ?? 0;
    seen[block.subjectId] = occurrence + 1;

    if (list.length === 0) return [];

    const total = totals[block.subjectId] || 1;
    const index =
      (((roundIndex * total + occurrence) % list.length) + list.length) %
      list.length;
    return [list[index].id];
  });
}

/**
 * Distribui e intercala blocos de estudo evitando matérias idênticas seguidas
 * (algoritmo guloso por maior saldo restante com restrição de adjacência).
 */
export function generateStudyCycle(
  subjects: SubjectCycleInput[],
  options: CycleGeneratorOptions
): GeneratedCycleResult {
  if (subjects.length === 0) {
    return { blocks: [], allocations: [], totalMinutes: 0 };
  }

  const blockMinutes = Math.max(25, Math.min(180, Math.round(options.blockDurationMinutes || 60)));
  const totalTargetMinutes = Math.max(
    blockMinutes * subjects.length,
    Math.round((options.weeklyHoursGoal || 20) * 60)
  );
  const totalBlocks = Math.max(
    subjects.length,
    Math.round(totalTargetMinutes / blockMinutes)
  );
  const minBlocks = options.minBlocksPerSubject ?? 1;

  // 1. Relevância = Peso * max(Questões, 1) * FatorDeNecessidade
  const scored = subjects.map((sub) => {
    const safeWeight = Math.max(0.25, Number(sub.weight) || 1);
    const safeQuestions = Math.max(1, Number(sub.questionsCount) || 5);
    const needFactor = computeNeedFactor(sub.proficiencyLevel, sub.accuracyRate);
    const relevanceScore = safeWeight * Math.pow(safeQuestions, 0.85) * needFactor;
    return {
      subject: sub,
      relevanceScore,
    };
  });

  const sumScores = scored.reduce((acc, item) => acc + item.relevanceScore, 0) || 1;

  // 2. Método dos maiores restos garantindo ao menos minBlocks por disciplina
  const baseBlocks = Math.min(minBlocks, Math.floor(totalBlocks / subjects.length));
  let assignedBlocks = 0;

  const rawAllocations = scored.map((item) => {
    const exactBlocks = (item.relevanceScore / sumScores) * totalBlocks;
    const initial = Math.max(baseBlocks, Math.floor(exactBlocks));
    assignedBlocks += initial;
    return {
      ...item,
      exactBlocks,
      blocksCount: initial,
      remainder: exactBlocks - Math.floor(exactBlocks),
    };
  });

  // Ajusta caso a soma inicial ultrapasse ou fique abaixo de totalBlocks
  while (assignedBlocks < totalBlocks) {
    rawAllocations.sort((a, b) => b.remainder - a.remainder || b.relevanceScore - a.relevanceScore);
    rawAllocations[0].blocksCount += 1;
    rawAllocations[0].remainder -= 1;
    assignedBlocks += 1;
  }

  while (assignedBlocks > totalBlocks) {
    rawAllocations.sort((a, b) => b.blocksCount - a.blocksCount || a.relevanceScore - b.relevanceScore);
    if (rawAllocations[0].blocksCount <= 1) break;
    rawAllocations[0].blocksCount -= 1;
    assignedBlocks -= 1;
  }

  const finalTotalMinutes = rawAllocations.reduce(
    (acc, item) => acc + item.blocksCount * blockMinutes,
    0
  );

  const allocations: SubjectAllocationSummary[] = rawAllocations
    .sort((a, b) => b.blocksCount - a.blocksCount || b.relevanceScore - a.relevanceScore)
    .map((item) => ({
      subjectId: item.subject.id,
      subjectName: item.subject.name,
      relevanceScore: Number(item.relevanceScore.toFixed(2)),
      sharePercentage: Number(
        (((item.blocksCount * blockMinutes) / (finalTotalMinutes || 1)) * 100).toFixed(1)
      ),
      totalMinutes: item.blocksCount * blockMinutes,
      blocksCount: item.blocksCount,
    }));

  // 3. Intercalação inteligente para evitar fadiga cognitiva (mesma matéria em sequência)
  const pool = rawAllocations.map((item) => ({
    subject: item.subject,
    remaining: item.blocksCount,
    total: item.blocksCount,
    used: 0,
  }));

  const blocks: GeneratedCycleBlock[] = [];
  let lastSubjectId: string | null = null;

  for (let idx = 0; idx < assignedBlocks; idx++) {
    const candidates = pool.filter((p) => p.remaining > 0);
    if (candidates.length === 0) break;

    const nonAdjacent = candidates.filter((p) => p.subject.id !== lastSubjectId);
    const selectionPool = nonAdjacent.length > 0 ? nonAdjacent : candidates;

    // Prioriza quem tem maior proporção restante para distribuir uniformemente ao longo da rodada
    selectionPool.sort((a, b) => {
      const ratioDiff = b.remaining / b.total - a.remaining / a.total;
      if (Math.abs(ratioDiff) > 0.05) return ratioDiff;
      return b.remaining - a.remaining;
    });

    const chosen = selectionPool[0];
    blocks.push({
      subjectId: chosen.subject.id,
      subjectName: chosen.subject.name,
      orderIndex: idx,
      targetMinutes: blockMinutes,
      focusHint: pickFocusHint(
        chosen.subject.proficiencyLevel,
        chosen.used,
        chosen.subject.accuracyRate
      ),
      topicIds: [],
    });

    chosen.remaining -= 1;
    chosen.used += 1;
    lastSubjectId = chosen.subject.id;
  }

  // 4. Distribui os tópicos do edital em cada bloco, respeitando a rodada
  const topicsBySubject: Record<string, ReadonlyArray<{ id: string }>> = {};
  for (const sub of subjects) {
    topicsBySubject[sub.id] = sub.topics ?? [];
  }
  const topicAssignments = assignTopicsByRound(
    blocks,
    topicsBySubject,
    options.roundIndex ?? 0
  );
  blocks.forEach((block, index) => {
    block.topicIds = topicAssignments[index] ?? [];
  });

  return {
    blocks,
    allocations,
    totalMinutes: finalTotalMinutes,
  };
}
