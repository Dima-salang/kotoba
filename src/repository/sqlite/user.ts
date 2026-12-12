import { eq } from 'drizzle-orm';
import { dailyLogs, userProgress } from '../../db/schema';
import {
  DEFAULT_PROGRESS_ID,
  getTodayDateString,
  getYesterdayDateString,
} from '../helpers';
import type { KotobaDb } from '../types';

export async function recordUserProgressInDb(
  db: KotobaDb,
  xpEarned: number,
  lessonsCompleted = 1
): Promise<void> {
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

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
        lessonsCompleted: todayLog.lessonsCompleted + lessonsCompleted,
      })
      .where(eq(dailyLogs.studyDate, today));
  } else {
    await db.insert(dailyLogs).values({
      studyDate: today,
      xpEarned,
      lessonsCompleted,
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
