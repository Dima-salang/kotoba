export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface SrsCardState {
  itemId: string;
  front: string;
  back: string;
  dueDate: string;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  createdAt: string;
}

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes the next FSRS-inspired review state for a card given a user rating.
 * Pure function: does not mutate input.
 */
export function scheduleSrsCard(
  card: SrsCardState,
  rating: SrsRating,
  now: Date = new Date()
): SrsCardState {
  const isNew = card.reps === 0;
  let difficulty = card.difficulty || 5;
  let stability = card.stability;
  let reps = card.reps;
  let lapses = card.lapses;
  let intervalMs: number;

  if (rating === 'again') {
    lapses += 1;
    reps = 0;
    difficulty = clamp(difficulty + 0.8, 1, 10);
    stability = Math.max(0.2, stability * 0.3);
    intervalMs = 1 * MINUTE_MS;
  } else if (isNew) {
    reps = 1;
    const initialDays: Record<Exclude<SrsRating, 'again'>, number> = {
      hard: 0.5,
      good: 1,
      easy: 4,
    };
    const initialDifficulty: Record<Exclude<SrsRating, 'again'>, number> = {
      hard: 6.2,
      good: 5.0,
      easy: 3.5,
    };
    stability = initialDays[rating];
    difficulty = initialDifficulty[rating];
    intervalMs = stability * DAY_MS;
  } else {
    reps += 1;
    const difficultyDelta: Record<Exclude<SrsRating, 'again'>, number> = {
      hard: 0.35,
      good: -0.1,
      easy: -0.45,
    };
    const growthFactor: Record<Exclude<SrsRating, 'again'>, number> = {
      hard: 1.25,
      good: 2.1,
      easy: 2.8,
    };
    difficulty = clamp(difficulty + difficultyDelta[rating], 1, 10);
    const difficultyPenalty = 1 + (10 - difficulty) * 0.06;
    stability = Math.max(0.5, stability * growthFactor[rating] * (difficultyPenalty / 1.3));
    intervalMs = Math.round(stability * DAY_MS);
  }

  const nextDue = new Date(now.getTime() + intervalMs).toISOString();

  return {
    ...card,
    dueDate: nextDue,
    stability: Number(stability.toFixed(3)),
    difficulty: Number(difficulty.toFixed(2)),
    reps,
    lapses,
  };
}

export function formatIntervalMs(ms: number): string {
  if (ms < 60 * MINUTE_MS) {
    const mins = Math.max(1, Math.round(ms / MINUTE_MS));
    return `${mins}m`;
  }
  if (ms < DAY_MS) {
    const hours = Math.max(1, Math.round(ms / (60 * MINUTE_MS)));
    return `${hours}h`;
  }
  const days = Math.max(1, Math.round(ms / DAY_MS));
  if (days >= 30) {
    const months = Math.round(days / 30);
    return `${months}mo`;
  }
  return `${days}d`;
}

export function previewSrsIntervals(
  card: SrsCardState,
  now: Date = new Date()
): Record<SrsRating, string> {
  const ratings: SrsRating[] = ['again', 'hard', 'good', 'easy'];
  const result = {} as Record<SrsRating, string>;
  for (const rating of ratings) {
    const next = scheduleSrsCard(card, rating, now);
    const diffMs = Math.max(MINUTE_MS, new Date(next.dueDate).getTime() - now.getTime());
    result[rating] = formatIntervalMs(diffMs);
  }
  return result;
}
