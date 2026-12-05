import { drizzle } from 'drizzle-orm/sql-js';
import initSqlJs from 'sql.js';
import { describe, expect, it } from 'vitest';
import { SCHEMA_STATEMENTS } from '../../db/bootstrap';
import * as schema from '../../db/schema';
import { parseCourseBundle } from '../../services/course-importer';
import {
  createKotobaLocalStore,
  createSqliteRepository,
  createZustandRepository,
  type KotobaRepository,
} from '../index';

async function createInMemorySqliteRepo(): Promise<KotobaRepository> {
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  const db = drizzle(sqlite, { schema });

  return createSqliteRepository(db, {
    ensureSchema: async () => {
      for (const stmt of SCHEMA_STATEMENTS) {
        sqlite.run(stmt);
      }
    },
  });
}

function createInMemoryZustandRepo(): KotobaRepository {
  const store = createKotobaLocalStore(null);
  return createZustandRepository(store);
}

function makeMultipleChoiceExercise(idx: number, conceptKey: string, front: string, back: string) {
  return {
    type: 'multiple_choice',
    prompt: `Question ${idx}: What does ${front} mean?`,
    options: [
      { label: back },
      { label: 'Wrong A' },
      { label: 'Wrong B' },
    ],
    correctIndex: 0,
    explanation: `${front} means ${back}.`,
    concepts: [{ key: conceptKey, front, back }],
  };
}

const SAMPLE_COURSE_JSON = JSON.stringify({
  subject: 'Japanese',
  unitTitle: 'Greetings',
  unitDescription: 'Basic everyday greetings',
  unitIcon: 'wave',
  lessons: [
    {
      title: 'Morning & Evening',
      type: 'vocab',
      lecture: {
        title: 'Morning & Evening',
        summary: 'Learn standard time-of-day greetings.',
        items: [
          {
            hiragana: 'おはよう',
            romaji: 'ohayou',
            english: 'Good morning',
          },
        ],
      },
      exercises: Array.from({ length: 10 }, (_, idx) =>
        makeMultipleChoiceExercise(
          idx + 1,
          'greeting:ohayou',
          'おはよう (ohayou)',
          'Good morning'
        )
      ),
    },
    {
      title: 'Parting',
      type: 'vocab',
      lecture: {
        title: 'Parting',
        summary: 'Saying goodbye.',
        items: [
          {
            hiragana: 'またね',
            romaji: 'matane',
            english: 'See you later',
          },
        ],
      },
      exercises: Array.from({ length: 10 }, (_, idx) =>
        makeMultipleChoiceExercise(
          idx + 1,
          'greeting:matane',
          'またね (matane)',
          'See you later'
        )
      ),
    },
  ],
});

const backends: Array<{
  name: string;
  createRepo: () => Promise<KotobaRepository>;
}> = [
  { name: 'sqlite (sql.js)', createRepo: createInMemorySqliteRepo },
  { name: 'zustand (in-memory)', createRepo: async () => createInMemoryZustandRepo() },
];

describe.each(backends)('KotobaRepository ($name)', ({ createRepo }) => {
  it('seeds starter course and initial progress on first load', async () => {
    const repo = await createRepo();
    const snapshot = await repo.loadDashboardSnapshot();

    expect(snapshot.subjects.length).toBeGreaterThan(0);
    expect(snapshot.units.length).toBeGreaterThan(0);
    expect(snapshot.units[0].lessons.length).toBeGreaterThan(0);
    expect(snapshot.units[0].lessons[0].isLocked).toBe(false);
    expect(snapshot.progress.userXP).toBe(0);
    expect(snapshot.progress.streak).toBe(0);
    expect(snapshot.totalCardsCount).toBeGreaterThan(0);
  });

  it('loads exercises for a lesson and records completion + unlocks next lesson', async () => {
    const repo = await createRepo();
    const initial = await repo.loadDashboardSnapshot();
    const firstUnit = initial.units[0];
    const firstLesson = firstUnit.lessons[0];

    const exercises = await repo.loadLessonExercises(firstLesson.id);
    expect(exercises.length).toBeGreaterThan(0);

    await repo.recordLessonCompletion(firstLesson.id, 25);

    const updated = await repo.loadDashboardSnapshot();
    const updatedUnit = updated.units.find((u) => u.id === firstUnit.id)!;
    expect(updatedUnit.lessons[0].completedCount).toBe(1);
    if (updatedUnit.lessons.length > 1) {
      expect(updatedUnit.lessons[1].isLocked).toBe(false);
    }
    expect(updated.progress.userXP).toBe(25);
    expect(updated.progress.streak).toBe(1);
    expect(updated.dailyLogs).toHaveLength(1);
    expect(updated.dailyLogs[0].xpEarned).toBe(25);
    expect(updated.dailyLogs[0].lessonsCompleted).toBe(1);
  });

  it('imports a normalized course and schedules SRS reviews', async () => {
    const repo = await createRepo();
    const parsed = parseCourseBundle(SAMPLE_COURSE_JSON);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const importResult = await repo.importNormalizedCourse(parsed.value);
    expect(importResult.ok).toBe(true);

    const snapshot = await repo.loadDashboardSnapshot();
    const greetingsUnit = snapshot.units.find(
      (u) => u.id === parsed.value.unitId
    );
    expect(greetingsUnit).toBeDefined();
    expect(greetingsUnit?.lessons).toHaveLength(2);
    expect(greetingsUnit?.lessons[0].isLocked).toBe(false);
    expect(greetingsUnit?.lessons[1].isLocked).toBe(true);

    const dueCards = await repo.loadDueSrsCards();
    const ohayouCard = dueCards.find((c) => c.itemId === 'greeting:ohayou');
    expect(ohayouCard).toBeDefined();
    if (!ohayouCard) return;

    const reviewed = await repo.submitSrsReview(ohayouCard, 'good');
    expect(reviewed.reps).toBe(1);
    expect(reviewed.dueDate > ohayouCard.dueDate).toBe(true);

    const allCards = await repo.loadAllSrsCards();
    const persisted = allCards.find((c) => c.itemId === 'greeting:ohayou');
    expect(persisted?.reps).toBe(1);
    expect(persisted?.dueDate).toBe(reviewed.dueDate);
  });
});
