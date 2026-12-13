export type ReviewRating = 1 | 2 | 3 | 4; // 1: Errei, 2: Difícil, 3: Bom, 4: Fácil

export interface FlashcardScheduleState {
  easeFactor: number; // Mínimo 1.30, padrão 2.50
  intervalDays: number; // Dias até próxima revisão (0 = mesmo dia / aprendendo)
  repetitions: number; // Acertos consecutivos
}

export interface ScheduledFlashcardResult extends FlashcardScheduleState {
  nextReviewAt: string; // ISO timestamp
  humanInterval: string; // Ex: "10 min", "1 dia", "4 dias"
}

const MIN_EASE_FACTOR = 1.3;

export function formatIntervalLabel(intervalDays: number, rating?: ReviewRating): string {
  if (rating === 1) return "< 10 min";
  if (intervalDays <= 0) return "Hoje";
  if (intervalDays === 1) return "1 dia";
  if (intervalDays < 30) return `${intervalDays} dias`;
  const months = Number((intervalDays / 30).toFixed(1));
  return `${months} ${months === 1 ? "mês" : "meses"}`;
}

/**
 * Calcula o próximo agendamento do flashcard utilizando SM-2 aprimorado (estilo Anki/FSRS leve).
 */
export function calculateNextReview(
  current: FlashcardScheduleState,
  rating: ReviewRating,
  now: Date = new Date()
): ScheduledFlashcardResult {
  let easeFactor = Math.max(MIN_EASE_FACTOR, Number(current.easeFactor) || 2.5);
  let repetitions = Math.max(0, Math.floor(current.repetitions || 0));
  let intervalDays = Math.max(0, Math.floor(current.intervalDays || 0));

  const nextDate = new Date(now.getTime());

  if (rating === 1) {
    // Errei -> reinicia sequência, revisa em 10 minutos no mesmo dia
    repetitions = 0;
    intervalDays = 0;
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor - 0.2).toFixed(2)));
    nextDate.setMinutes(nextDate.getMinutes() + 10);
  } else if (rating === 2) {
    // Difícil -> avanço conservador
    easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor - 0.15).toFixed(2)));
    if (repetitions === 0) {
      intervalDays = 1;
    } else {
      intervalDays = Math.max(1, Math.round(Math.max(1, intervalDays) * 1.2));
    }
    repetitions += 1;
    nextDate.setDate(nextDate.getDate() + intervalDays);
  } else if (rating === 3) {
    // Bom -> curva clássica otimizada para concurso (1d -> 3d -> round(interval * ease))
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 3;
    } else {
      intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * easeFactor));
    }
    repetitions += 1;
    nextDate.setDate(nextDate.getDate() + intervalDays);
  } else {
    // 4: Fácil -> salto acelerado + bônus de facilidade
    easeFactor = Number((easeFactor + 0.15).toFixed(2));
    if (repetitions === 0) {
      intervalDays = 4;
    } else if (repetitions === 1) {
      intervalDays = 7;
    } else {
      intervalDays = Math.max(intervalDays + 2, Math.round(intervalDays * easeFactor * 1.3));
    }
    repetitions += 1;
    nextDate.setDate(nextDate.getDate() + intervalDays);
  }

  return {
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewAt: nextDate.toISOString(),
    humanInterval: formatIntervalLabel(intervalDays, rating),
  };
}

/**
 * Devolve os rótulos dos 4 botões de resposta para exibir na interface de revisão.
 */
export function previewRatingIntervals(
  current: FlashcardScheduleState,
  now: Date = new Date()
): Record<ReviewRating, string> {
  return {
    1: calculateNextReview(current, 1, now).humanInterval,
    2: calculateNextReview(current, 2, now).humanInterval,
    3: calculateNextReview(current, 3, now).humanInterval,
    4: calculateNextReview(current, 4, now).humanInterval,
  };
}
