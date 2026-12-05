import { asc, eq } from 'drizzle-orm';
import { dailyLogs, exercises, lessons, userProgress } from '../../db/schema';
import type { Exercise } from '../../domain/exercise';
import {
  DEFAULT_PROGRESS_ID,
  getTodayDateString,
  getYesterdayDateString,
  parseExerciseRows,
} from '../helpers';
import type { KotobaDb } from '../types';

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
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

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

  const [todayLog] = await db
    .select()
    .from(dailyLogs)
    .where(eq(dailyLogs.studyDate, today));
  const [yesterdayLog] = await db
    .select()
    .from(dailyLogs)
    .where(eq(dailyLogs.studyDate, yesterday));

  if (todayLog) {
    await db
      .update(dailyLogs)
      .set({
        xpEarned: todayLog.xpEarned + xpEarned,
        lessonsCompleted: todayLog.lessonsCompleted + 1,
      })
      .where(eq(dailyLogs.studyDate, today));
  } else {
    await db.insert(dailyLogs).values({
      studyDate: today,
      xpEarned,
      lessonsCompleted: 1,
    });
  }

  const [progress] = await db
    .select()
    .from(userProgress)
    .where(eq(userProgress.id, DEFAULT_PROGRESS_ID));

  const currentStreak = progress?.streak ?? 0;
  const nextStreak = todayLog
    ? Math.max(1, currentStreak)
    : yesterdayLog
      ? currentStreak + 1
      : 1;

  await db
    .update(userProgress)
    .set({
      userXP: (progress?.userXP ?? 0) + xpEarned,
      streak: nextStreak,
    })
    .where(eq(userProgress.id, DEFAULT_PROGRESS_ID));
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
