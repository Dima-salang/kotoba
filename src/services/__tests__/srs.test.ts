import { describe, expect, it } from 'vitest';
import {
  formatIntervalMs,
  previewSrsIntervals,
  scheduleSrsCard,
  type SrsCardState,
} from '../srs';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

function makeCard(overrides: Partial<SrsCardState> = {}): SrsCardState {
  return {
    itemId: 'vocab:neko',
    front: '猫 (neko)',
    back: 'cat',
    dueDate: '2026-01-01T00:00:00.000Z',
    stability: 0,
    difficulty: 0,
    reps: 0,
    lapses: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('scheduleSrsCard', () => {
  const now = new Date('2026-05-01T12:00:00.000Z');

  it('does not mutate the input card', () => {
    const card = makeCard();
    const snapshot = { ...card };

    scheduleSrsCard(card, 'good', now);

    expect(card).toEqual(snapshot);
  });

  it('schedules a new card for hard, good, and easy ratings', () => {
    const card = makeCard();

    const hard = scheduleSrsCard(card, 'hard', now);
    expect(hard.reps).toBe(1);
    expect(hard.lapses).toBe(0);
    expect(hard.stability).toBe(0.5);
    expect(hard.difficulty).toBe(6.2);
    expect(hard.dueDate).toBe(new Date(now.getTime() + 0.5 * DAY_MS).toISOString());

    const good = scheduleSrsCard(card, 'good', now);
    expect(good.reps).toBe(1);
    expect(good.stability).toBe(1);
    expect(good.difficulty).toBe(5);
    expect(good.dueDate).toBe(new Date(now.getTime() + 1 * DAY_MS).toISOString());

    const easy = scheduleSrsCard(card, 'easy', now);
    expect(easy.reps).toBe(1);
    expect(easy.stability).toBe(4);
    expect(easy.difficulty).toBe(3.5);
    expect(easy.dueDate).toBe(new Date(now.getTime() + 4 * DAY_MS).toISOString());
  });

  it('resets reps, increments lapses, and schedules 1 minute on again', () => {
    const reviewed = makeCard({
      reps: 4,
      lapses: 1,
      stability: 5,
      difficulty: 4,
    });

    const next = scheduleSrsCard(reviewed, 'again', now);

    expect(next.reps).toBe(0);
    expect(next.lapses).toBe(2);
    expect(next.difficulty).toBe(4.8);
    expect(next.stability).toBe(1.5);
    expect(next.dueDate).toBe(new Date(now.getTime() + MINUTE_MS).toISOString());
  });

  it('clamps difficulty between 1 and 10 and keeps minimum stability on again', () => {
    const lowStability = makeCard({ reps: 2, stability: 0.1, difficulty: 9.8 });
    const lapsed = scheduleSrsCard(lowStability, 'again', now);

    expect(lapsed.difficulty).toBe(10);
    expect(lapsed.stability).toBe(0.2);

    const easyCard = makeCard({ reps: 3, stability: 2, difficulty: 1.1 });
    const nextEasy = scheduleSrsCard(easyCard, 'easy', now);
    expect(nextEasy.difficulty).toBe(1);
  });

  it('grows stability on subsequent reviews according to rating', () => {
    const card = makeCard({ reps: 2, stability: 2, difficulty: 5 });

    const hard = scheduleSrsCard(card, 'hard', now);
    const good = scheduleSrsCard(card, 'good', now);
    const easy = scheduleSrsCard(card, 'easy', now);

    expect(hard.reps).toBe(3);
    expect(good.reps).toBe(3);
    expect(easy.reps).toBe(3);
    expect(hard.stability).toBeGreaterThan(card.stability);
    expect(good.stability).toBeGreaterThan(hard.stability);
    expect(easy.stability).toBeGreaterThan(good.stability);
  });
});

describe('formatIntervalMs', () => {
  it('formats minutes, hours, days, and months', () => {
    expect(formatIntervalMs(30_000)).toBe('1m');
    expect(formatIntervalMs(15 * MINUTE_MS)).toBe('15m');
    expect(formatIntervalMs(60 * MINUTE_MS)).toBe('1h');
    expect(formatIntervalMs(12 * 60 * MINUTE_MS)).toBe('12h');
    expect(formatIntervalMs(1 * DAY_MS)).toBe('1d');
    expect(formatIntervalMs(14 * DAY_MS)).toBe('14d');
    expect(formatIntervalMs(30 * DAY_MS)).toBe('1mo');
    expect(formatIntervalMs(75 * DAY_MS)).toBe('3mo');
  });
});

describe('previewSrsIntervals', () => {
  it('returns human-readable intervals for all four ratings', () => {
    const now = new Date('2026-05-01T12:00:00.000Z');
    const preview = previewSrsIntervals(makeCard(), now);

    expect(preview).toEqual({
      again: '1m',
      hard: '12h',
      good: '1d',
      easy: '4d',
    });
  });
});
