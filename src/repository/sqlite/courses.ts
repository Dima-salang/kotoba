import { eq } from 'drizzle-orm';
import { STARTER_COURSE_BUNDLE } from '../../data/starter-course';
import { subjects, units, userProgress } from '../../db/schema';
import type { Result } from '../../lib/result';
import {
  parseCourseBundle,
  saveCourseToDb,
  type NormalizedCourse,
} from '../../services/course-importer';
import { DEFAULT_PROGRESS_ID } from '../helpers';
import type { KotobaDb } from '../types';

export async function initializeSqliteRepository(
  db: KotobaDb,
  ensureSchema?: () => Promise<void>
): Promise<void> {
  if (ensureSchema) {
    await ensureSchema();
  }

  const existingSubjects = await db.select().from(subjects);
  if (existingSubjects.length === 0) {
    const parsed = parseCourseBundle(JSON.stringify(STARTER_COURSE_BUNDLE));
    if (parsed.ok) {
      await saveCourseToDb(db, parsed.value, 1);
    }
  }

  const existingProgress = await db
    .select()
    .from(userProgress)
    .where(eq(userProgress.id, DEFAULT_PROGRESS_ID));
  if (existingProgress.length === 0) {
    await db.insert(userProgress).values({
      id: DEFAULT_PROGRESS_ID,
      userXP: 0,
      streak: 0,
    });
  }
}

export async function importCourseToDb(
  db: KotobaDb,
  course: NormalizedCourse
): Promise<Result<void>> {
  const existingUnits = await db.select().from(units);
  const nextOrder = existingUnits.length + 1;
  return saveCourseToDb(db, course, nextOrder);
}
