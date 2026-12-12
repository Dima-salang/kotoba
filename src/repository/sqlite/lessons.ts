import { asc, eq } from 'drizzle-orm';
import { exercises, lessons } from '../../db/schema';
import type { Exercise } from '../../domain/exercise';
import { parseExerciseRows } from '../helpers';
import type { KotobaDb } from '../types';
import { recordUserProgressInDb } from './user';

export async function loadLessonExercisesFromDb(
  db: KotobaDb,
  lessonId: string
): Promise<Exercise[]> {
  const rawRows = await db
    .select()
    .from(exercises)
    .where(eq(exercises.lessonId, lessonId))
    .orderBy(asc(exercises.orderIndex));

  return parseExerciseRows(rawRows);
}

export async function recordLessonCompletionInDb(
  db: KotobaDb,
  lessonId: string,
  xpEarned: number
): Promise<void> {
  const [targetLesson] = await db
    .select()
    .from(lessons)
    .where(eq(lessons.id, lessonId));

  if (targetLesson) {
    await db
      .update(lessons)
      .set({
        completedCount: targetLesson.completedCount + 1,
        isLocked: false,
      })
      .where(eq(lessons.id, lessonId));

    const unitLessons = await db
      .select()
      .from(lessons)
      .where(eq(lessons.unitId, targetLesson.unitId))
      .orderBy(asc(lessons.orderIndex));

    const nextLesson = unitLessons.find(
      (l) => l.orderIndex > targetLesson.orderIndex
    );
    if (nextLesson && nextLesson.isLocked) {
      await db
        .update(lessons)
        .set({ isLocked: false })
        .where(eq(lessons.id, nextLesson.id));
    }
  }

  // update user progress with xp gained
  await recordUserProgressInDb(db, xpEarned, 1);
}

// unlock lesson
export async function unlockLessonInDb(
  db: KotobaDb,
  lessonId: string
) {
  await db
    .update(lessons)
    .set({ isLocked: false })
    .where(eq(lessons.id, lessonId));
}
