import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/sql-js';
import initSqlJs from 'sql.js';
import { describe, expect, it } from 'vitest';
import * as schema from '../../db/schema';
import { exercises, lessons, srsCards, subjects, units } from '../../db/schema';
import { parseCourseBundle } from '../../services/course-importer';
import { saveCourseToDb } from '../sqlite/courses';
import type { KotobaDb } from '../types';

function makeExercise(idx: number, conceptKey: string, front: string, back: string) {
  return {
    type: 'multiple_choice',
    prompt: `Prompt ${idx}`,
    options: [{ label: back }, { label: 'Other' }],
    correctIndex: 0,
    explanation: `Explanation ${idx}`,
    concepts: [{ key: conceptKey, front, back }],
  };
}

function makeValidBundle(overrides: Record<string, unknown> = {}) {
  return {
    subject: 'Japanese Basics',
    unitTitle: 'Unit One!',
    unitDescription: 'Starter unit',
    unitIcon: 'book',
    lessons: [
      {
        title: 'Lesson A',
        type: 'vocab',
        lecture: {
          title: 'Lesson A',
          summary: 'Summary A',
          items: [{ term: 'いぬ', subtitle: 'inu', meaning: 'dog' }],
        },
        exercises: Array.from({ length: 10 }, (_, idx) =>
          makeExercise(idx + 1, 'vocab:inu', '犬 (inu)', 'dog')
        ),
      },
      {
        title: 'Lesson B',
        type: 'vocab',
        lecture: {
          title: 'Lesson B',
          summary: 'Summary B',
          items: [{ term: 'ねこ', subtitle: 'neko', meaning: 'cat' }],
        },
        exercises: Array.from({ length: 10 }, (_, idx) =>
          makeExercise(idx + 1, idx === 0 ? 'vocab:inu' : 'vocab:neko', '猫 (neko)', 'cat')
        ),
      },
    ],
    ...overrides,
  };
}

async function createTestDb(): Promise<KotobaDb> {
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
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
  return drizzle(sqlite, { schema });
}

describe('saveCourseToDb', () => {
  it('persists subject, unit, lessons (first unlocked only), exercises, and SRS cards', async () => {
    const db = await createTestDb();
    const parsed = parseCourseBundle(JSON.stringify(makeValidBundle()));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const saveRes = await saveCourseToDb(db, parsed.value, 1);
    expect(saveRes.ok).toBe(true);

    const dbSubjects = await db.select().from(subjects);
    const dbUnits = await db.select().from(units);
    const dbLessons = await db.select().from(lessons);
    const dbExercises = await db.select().from(exercises);
    const dbCards = await db.select().from(srsCards);

    expect(dbSubjects).toHaveLength(1);
    expect(dbUnits).toHaveLength(1);
    expect(dbLessons).toHaveLength(2);
    expect(dbLessons.find((l) => l.orderIndex === 1)?.isLocked).toBe(false);
    expect(dbLessons.find((l) => l.orderIndex === 2)?.isLocked).toBe(true);
    expect(dbExercises).toHaveLength(20);
    expect(dbCards).toHaveLength(2);
  });

  it('updates unit/lesson metadata on re-import without overwriting existing SRS progress', async () => {
    const db = await createTestDb();
    const initial = parseCourseBundle(JSON.stringify(makeValidBundle()));
    expect(initial.ok).toBe(true);
    if (!initial.ok) return;

    await saveCourseToDb(db, initial.value, 1);

    await db
      .update(srsCards)
      .set({ reps: 5, stability: 12.5, dueDate: '2030-01-01T00:00:00.000Z' });

    const updatedBundle = makeValidBundle({ unitDescription: 'Updated description' });
    const reParsed = parseCourseBundle(JSON.stringify(updatedBundle));
    expect(reParsed.ok).toBe(true);
    if (!reParsed.ok) return;

    const reSave = await saveCourseToDb(db, reParsed.value, 2);
    expect(reSave.ok).toBe(true);

    const [unitRow] = await db.select().from(units);
    expect(unitRow.description).toBe('Updated description');

    const dbCards = await db.select().from(srsCards);
    const inuCard = dbCards.find((c) => c.itemId === 'vocab:inu');
    expect(inuCard?.reps).toBe(5);
    expect(inuCard?.stability).toBe(12.5);
    expect(inuCard?.dueDate).toBe('2030-01-01T00:00:00.000Z');
  });

  it('returns err Result when database write throws', async () => {
    const parsed = parseCourseBundle(JSON.stringify(makeValidBundle()));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const brokenDb = {
      insert() {
        throw new Error('disk full');
      },
    } as unknown as KotobaDb;

    const res = await saveCourseToDb(brokenDb, parsed.value, 1);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toContain('Database write failed: disk full');
  });
});
