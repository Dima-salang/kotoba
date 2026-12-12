import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/sql-js';
import initSqlJs from 'sql.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import * as schema from '../../db/schema';
import { parseCourseBundle } from '../../services/course-importer';
import {
  createKotobaLocalStore,
  createSqliteRepository,
  createZustandRepository,
  LOCAL_STORAGE_KEY,
  type KotobaRepository,
} from '../index';

function applyMigrations(sqlite: initSqlJs.Database): void {
  const migrationsDir = join(process.cwd(), 'src-tauri', 'migrations');
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = readFileSync(join(migrationsDir, file), 'utf8');
    for (const stmt of sql.split('--> statement-breakpoint')) {
      const trimmed = stmt.trim();
      if (trimmed) sqlite.run(trimmed);
    }
  }
}

async function createInMemorySqliteRepo(): Promise<KotobaRepository> {
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  const db = drizzle(sqlite, { schema });
  let migrated = false;

  return createSqliteRepository(db, {
    ensureSchema: async () => {
      if (migrated) return;
      applyMigrations(sqlite);
      migrated = true;
    },
  });
}

function createInMemoryZustandRepo(): KotobaRepository {
  const store = createKotobaLocalStore(null);
  return createZustandRepository(store);
}

function makeMultipleChoiceExercise(
  idx: number,
  conceptKey: string,
  front: string,
  back: string
) {
  return {
    type: 'multiple_choice',
    prompt: `Question ${idx}: What does ${front} mean?`,
    options: [{ label: back }, { label: 'Wrong A' }, { label: 'Wrong B' }],
    correctIndex: 0,
    explanation: `${front} means ${back}.`,
    concepts: [{ key: conceptKey, front, back }],
  };
}

function makeSampleCourseJson(unitDescription = 'Basic everyday greetings') {
  return JSON.stringify({
    subject: 'Japanese',
    unitTitle: 'Greetings',
    unitDescription,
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
              term: 'おはよう',
              subtitle: 'ohayou',
              meaning: 'Good morning',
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
              term: 'またね',
              subtitle: 'matane',
              meaning: 'See you later',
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
}

const backends: Array<{
  name: string;
  createRepo: () => Promise<KotobaRepository>;
}> = [
  { name: 'sqlite (sql.js)', createRepo: createInMemorySqliteRepo },
  {
    name: 'zustand (in-memory)',
    createRepo: async () => createInMemoryZustandRepo(),
  },
];

describe.each(backends)('KotobaRepository ($name)', ({ createRepo }) => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('seeds starter course idempotently and initializes default progress', async () => {
    const repo = await createRepo();
    await repo.initialize();
    const firstSnapshot = await repo.loadDashboardSnapshot();
    await repo.initialize();

    const snapshot = await repo.loadDashboardSnapshot();

    expect(snapshot.subjects).toHaveLength(1);
    expect(snapshot.units.length).toBeGreaterThanOrEqual(1);
    expect(snapshot.units).toHaveLength(firstSnapshot.units.length);
    expect(snapshot.units[0].lessons.length).toBeGreaterThan(1);
    expect(snapshot.units[0].lessons[0].isLocked).toBe(false);
    expect(snapshot.units[0].lessons[1].isLocked).toBe(true);
    expect(snapshot.progress.userXP).toBe(0);
    expect(snapshot.progress.streak).toBe(0);
    expect(snapshot.totalCardsCount).toBeGreaterThan(0);
  });

  it('loads exercises for a lesson and unlocks only the next lesson in that unit', async () => {
    const repo = await createRepo();
    const parsed = parseCourseBundle(makeSampleCourseJson());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    await repo.importNormalizedCourse(parsed.value);

    const initial = await repo.loadDashboardSnapshot();
    const starterUnit = initial.units[0];
    const importedUnit = initial.units[1];
    const firstStarterLesson = starterUnit.lessons[0];

    const exercises = await repo.loadLessonExercises(firstStarterLesson.id);
    expect(exercises.length).toBeGreaterThan(0);

    await repo.recordLessonCompletion(firstStarterLesson.id, 25);

    const updated = await repo.loadDashboardSnapshot();
    const updatedStarter = updated.units.find((u) => u.id === starterUnit.id)!;
    const updatedImported = updated.units.find((u) => u.id === importedUnit.id)!;

    expect(updatedStarter.lessons[0].completedCount).toBe(1);
    expect(updatedStarter.lessons[1].isLocked).toBe(false);
    expect(updatedImported.lessons[1].isLocked).toBe(true);
  });

  it('tracks XP, daily logs, and streak across same-day, consecutive, and gap days', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T10:00:00.000Z'));

    const repo = await createRepo();
    const initial = await repo.loadDashboardSnapshot();
    const lessonId = initial.units[0].lessons[0].id;

    // Day 1: first completion -> streak 1
    await repo.recordLessonCompletion(lessonId, 20);
    let snap = await repo.loadDashboardSnapshot();
    expect(snap.progress.userXP).toBe(20);
    expect(snap.progress.streak).toBe(1);
    expect(snap.dailyLogs).toEqual([
      { studyDate: '2026-06-01', xpEarned: 20, lessonsCompleted: 1 },
    ]);

    // Day 1: second completion -> streak stays 1, log accumulates
    await repo.recordLessonCompletion(lessonId, 15);
    snap = await repo.loadDashboardSnapshot();
    expect(snap.progress.userXP).toBe(35);
    expect(snap.progress.streak).toBe(1);
    expect(snap.dailyLogs).toEqual([
      { studyDate: '2026-06-01', xpEarned: 35, lessonsCompleted: 2 },
    ]);

    // Day 2 (consecutive): streak increments to 2
    vi.setSystemTime(new Date('2026-06-02T10:00:00.000Z'));
    await repo.recordLessonCompletion(lessonId, 10);
    snap = await repo.loadDashboardSnapshot();
    expect(snap.progress.userXP).toBe(45);
    expect(snap.progress.streak).toBe(2);

    // Day 5 (gap): streak resets to 1
    vi.setSystemTime(new Date('2026-06-05T10:00:00.000Z'));
    await repo.recordLessonCompletion(lessonId, 10);
    snap = await repo.loadDashboardSnapshot();
    expect(snap.progress.userXP).toBe(55);
    expect(snap.progress.streak).toBe(1);
    expect(snap.dailyLogs.map((l) => l.studyDate)).toEqual([
      '2026-06-01',
      '2026-06-02',
      '2026-06-05',
    ]);
  });

  it('imports a course, filters due SRS cards after review, and preserves progress on re-import', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00.000Z'));

    const repo = await createRepo();
    const parsed = parseCourseBundle(makeSampleCourseJson());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const importResult = await repo.importNormalizedCourse(parsed.value);
    expect(importResult.ok).toBe(true);

    const dueBefore = await repo.loadDueSrsCards();
    const ohayouCard = dueBefore.find((c) => c.itemId === 'greeting:ohayou');
    expect(ohayouCard).toBeDefined();
    if (!ohayouCard) return;

    const reviewed = await repo.submitSrsReview(ohayouCard, 'good');
    expect(reviewed.reps).toBe(1);
    expect(reviewed.dueDate > ohayouCard.dueDate).toBe(true);

    const dueAfter = await repo.loadDueSrsCards();
    expect(dueAfter.some((c) => c.itemId === 'greeting:ohayou')).toBe(false);

    // Re-importing the same course updates metadata without wiping SRS progress
    const reParsed = parseCourseBundle(makeSampleCourseJson('Updated greetings'));
    expect(reParsed.ok).toBe(true);
    if (!reParsed.ok) return;

    await repo.importNormalizedCourse(reParsed.value);

    const snap = await repo.loadDashboardSnapshot();
    const updatedUnit = snap.units.find((u) => u.id === reParsed.value.unitId);
    expect(updatedUnit?.description).toBe('Updated greetings');

    const allCards = await repo.loadAllSrsCards();
    const persisted = allCards.find((c) => c.itemId === 'greeting:ohayou');
    expect(persisted?.reps).toBe(1);
    expect(persisted?.dueDate).toBe(reviewed.dueDate);
  });

  it('resets database progress, imported courses, and SRS history, then re-seeds starter data', async () => {
    const repo = await createRepo();
    const parsed = parseCourseBundle(makeSampleCourseJson());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    await repo.importNormalizedCourse(parsed.value);
    const beforeReset = await repo.loadDashboardSnapshot();
    await repo.recordLessonCompletion(beforeReset.units[0].lessons[0].id, 50);

    const due = await repo.loadDueSrsCards();
    await repo.submitSrsReview(due[0], 'good');

    await repo.resetDatabase();

    const afterReset = await repo.loadDashboardSnapshot();
    expect(afterReset.progress.userXP).toBe(0);
    expect(afterReset.progress.streak).toBe(0);
    expect(afterReset.dailyLogs).toEqual([]);
    expect(afterReset.units.some((u) => u.id === parsed.value.unitId)).toBe(false);
    expect(afterReset.units.length).toBeGreaterThan(0);
    expect(afterReset.units[0].lessons[0].completedCount).toBe(0);

    const resetCards = await repo.loadAllSrsCards();
    expect(resetCards.every((c) => c.reps === 0)).toBe(true);
  });

  it('merges lessons from separate bundles sharing the same unitId into one unit', async () => {
    const repo = await createRepo();

    const bundleA = parseCourseBundle(
      JSON.stringify({
        subject: 'Japanese',
        unitTitle: 'Shared Unit',
        lessons: [
          {
            title: 'Lesson 1.1: Morning',
            type: 'standard',
            lecture: {
              title: 'Morning',
              summary: 'Morning greetings',
              items: [{ term: 'おはよう', subtitle: 'ohayou', meaning: 'Good morning' }],
            },
            exercises: Array.from({ length: 10 }, (_, idx) =>
              makeMultipleChoiceExercise(idx + 1, 'shared:ohayou', 'おはよう', 'Good morning')
            ),
          },
        ],
      })
    );
    const bundleB = parseCourseBundle(
      JSON.stringify({
        subject: 'Japanese',
        unitTitle: 'Shared Unit',
        lessons: [
          {
            title: 'Lesson 1.2: Evening',
            type: 'standard',
            lecture: {
              title: 'Evening',
              summary: 'Evening greetings',
              items: [{ term: 'こんばんは', subtitle: 'konbanwa', meaning: 'Good evening' }],
            },
            exercises: Array.from({ length: 10 }, (_, idx) =>
              makeMultipleChoiceExercise(idx + 1, 'shared:konbanwa', 'こんばんは', 'Good evening')
            ),
          },
        ],
      })
    );

    expect(bundleA.ok && bundleB.ok).toBe(true);
    if (!bundleA.ok || !bundleB.ok) return;

    await repo.importNormalizedCourse(bundleA.value);
    await repo.importNormalizedCourse(bundleB.value);

    const snap = await repo.loadDashboardSnapshot();
    const sharedUnit = snap.units.find((u) => u.id === 'japanese-shared-unit');
    expect(sharedUnit).toBeDefined();
    expect(sharedUnit?.lessons.map((l) => l.title)).toEqual([
      'Lesson 1.1: Morning',
      'Lesson 1.2: Evening',
    ]);
    expect(sharedUnit?.lessons.map((l) => l.orderIndex)).toEqual([1, 2]);
    expect(sharedUnit?.lessons.map((l) => l.isLocked)).toEqual([false, true]);
  });

  it('unlocks a specific locked lesson without altering completedCount', async () => {
    const repo = await createRepo();
    const initial = await repo.loadDashboardSnapshot();
    const lockedLesson = initial.units[0].lessons.find((l) => l.isLocked);
    expect(lockedLesson).toBeDefined();
    if (!lockedLesson) return;

    await repo.unlockLesson(lockedLesson.id);

    const updated = await repo.loadDashboardSnapshot();
    const unlocked = updated.units[0].lessons.find((l) => l.id === lockedLesson.id);
    expect(unlocked?.isLocked).toBe(false);
    expect(unlocked?.completedCount).toBe(0);
  });
});

describe('Zustand local store persistence', () => {
  it('persists and rehydrates state across store instances using StateStorage', async () => {
    const backing = new Map<string, string>();
    const memoryStorage: StateStorage = {
      getItem: (name) => backing.get(name) ?? null,
      setItem: (name, value) => {
        backing.set(name, value);
      },
      removeItem: (name) => {
        backing.delete(name);
      },
    };

    const storeA = createKotobaLocalStore(memoryStorage);
    const repoA = createZustandRepository(storeA);
    const snapA = await repoA.loadDashboardSnapshot();
    await repoA.recordLessonCompletion(snapA.units[0].lessons[0].id, 40);

    expect(backing.has(LOCAL_STORAGE_KEY)).toBe(true);

    const storeB = createKotobaLocalStore(memoryStorage);
    const repoB = createZustandRepository(storeB);
    const snapB = await repoB.loadDashboardSnapshot();

    expect(snapB.progress.userXP).toBe(40);
    expect(snapB.progress.streak).toBe(1);
    expect(snapB.units[0].lessons[0].completedCount).toBe(1);
  });
});
