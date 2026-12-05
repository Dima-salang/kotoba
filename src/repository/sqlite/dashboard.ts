import { asc, eq, lte } from 'drizzle-orm';
import {
  dailyLogs,
  lessons,
  srsCards,
  subjects,
  units,
  userProgress,
} from '../../db/schema';
import { DEFAULT_PROGRESS_ID, parseLectureJson } from '../helpers';
import type { DashboardSnapshot, KotobaDb, LessonRecord } from '../types';

export async function loadDashboardSnapshotFromDb(
  db: KotobaDb
): Promise<DashboardSnapshot> {
  const nowIso = new Date().toISOString();

  const [
    allSubjects,
    allUnits,
    allLessons,
    progressRows,
    dueRows,
    allCards,
    logRows,
  ] = await Promise.all([
    db.select().from(subjects),
    db.select().from(units).orderBy(asc(units.orderIndex)),
    db.select().from(lessons).orderBy(asc(lessons.orderIndex)),
    db
      .select()
      .from(userProgress)
      .where(eq(userProgress.id, DEFAULT_PROGRESS_ID)),
    db.select().from(srsCards).where(lte(srsCards.dueDate, nowIso)),
    db.select().from(srsCards),
    db.select().from(dailyLogs).orderBy(asc(dailyLogs.studyDate)),
  ]);

  const lessonsByUnit = new Map<string, LessonRecord[]>();
  for (const lesson of allLessons) {
    const bucket = lessonsByUnit.get(lesson.unitId) ?? [];
    bucket.push({
      id: lesson.id,
      unitId: lesson.unitId,
      title: lesson.title,
      type: lesson.type,
      orderIndex: lesson.orderIndex,
      isLocked: lesson.isLocked,
      completedCount: lesson.completedCount,
      lecture: parseLectureJson(lesson.lectureJson),
    });
    lessonsByUnit.set(lesson.unitId, bucket);
  }

  return {
    subjects: allSubjects,
    units: allUnits.map((unit) => ({
      ...unit,
      lessons: lessonsByUnit.get(unit.id) ?? [],
    })),
    progress: progressRows[0] ?? {
      id: DEFAULT_PROGRESS_ID,
      userXP: 0,
      streak: 0,
    },
    dueCardsCount: dueRows.length,
    totalCardsCount: allCards.length,
    dailyLogs: logRows,
  };
}
