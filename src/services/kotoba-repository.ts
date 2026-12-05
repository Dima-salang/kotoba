import { asc, eq, lte } from 'drizzle-orm';
import { db } from '../db';
import { ensureDbSchema, isTauriRuntime } from '../db/bootstrap';
import {
  dailyLogs,
  exercises,
  lessons,
  srsCards,
  subjects,
  units,
  userProgress,
} from '../db/schema';
import { ExerciseSchema, type Exercise } from '../domain/exercise';
import {
  LessonLectureSchema,
  type LessonLecture,
} from '../domain/import-schema';
import { STARTER_COURSE_BUNDLE } from '../data/starter-course';
import {
  parseCourseBundle,
  saveCourseToDb,
  type NormalizedCourse,
} from './course-importer';
import { scheduleSrsCard, type SrsCardState, type SrsRating } from './srs';
import { err, ok, type Result } from '../lib/result';

export interface SubjectRecord {
  id: string;
  title: string;
}

export interface UnitRecord {
  id: string;
  subjectId: string;
  orderIndex: number;
  title: string;
  description: string | null;
  icon: string | null;
}

export interface LessonRecord {
  id: string;
  unitId: string;
  title: string;
  type: string;
  orderIndex: number;
  isLocked: boolean;
  completedCount: number;
  lecture: LessonLecture | null;
}

function parseLectureJson(raw: string | null | undefined): LessonLecture | null {
  if (!raw) return null;
  try {
    const parsed = LessonLectureSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export interface UnitWithLessons extends UnitRecord {
  lessons: LessonRecord[];
}

export interface DailyLogRecord {
  studyDate: string;
  xpEarned: number;
  lessonsCompleted: number;
}

export interface UserProgressRecord {
  id: string;
  userXP: number;
  streak: number;
}

export interface DashboardSnapshot {
  subjects: SubjectRecord[];
  units: UnitWithLessons[];
  progress: UserProgressRecord;
  dueCardsCount: number;
  totalCardsCount: number;
  dailyLogs: DailyLogRecord[];
}

interface LocalStoreData {
  subjects: SubjectRecord[];
  units: UnitRecord[];
  lessons: LessonRecord[];
  exercises: Array<{
    id: string;
    lessonId: string;
    vocabItemId: string | null;
    orderIndex: number;
    exerciseJson: string;
  }>;
  srsCards: SrsCardState[];
  dailyLogs: DailyLogRecord[];
  userProgress: UserProgressRecord;
}

const LOCAL_STORAGE_KEY = 'kotoba.store.v2';
const DEFAULT_PROGRESS_ID = 'default-user';

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayDateString(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function readLocalStore(): LocalStoreData {
  const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as LocalStoreData;
    } catch {
      // Fall through to fresh store if corrupted
    }
  }
  return {
    subjects: [],
    units: [],
    lessons: [],
    exercises: [],
    srsCards: [],
    dailyLogs: [],
    userProgress: { id: DEFAULT_PROGRESS_ID, userXP: 0, streak: 0 },
  };
}

function writeLocalStore(data: LocalStoreData): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
}

function saveCourseToLocalStore(course: NormalizedCourse, unitOrderIndex: number): void {
  const store = readLocalStore();
  const nowIso = new Date().toISOString();

  const existingSubject = store.subjects.find((s) => s.id === course.subjectId);
  if (existingSubject) {
    existingSubject.title = course.subject;
  } else {
    store.subjects.push({ id: course.subjectId, title: course.subject });
  }

  const existingUnit = store.units.find((u) => u.id === course.unitId);
  if (existingUnit) {
    existingUnit.subjectId = course.subjectId;
    existingUnit.title = course.title;
    existingUnit.description = course.description;
    existingUnit.icon = course.icon;
  } else {
    store.units.push({
      id: course.unitId,
      subjectId: course.subjectId,
      orderIndex: unitOrderIndex,
      title: course.title,
      description: course.description,
      icon: course.icon,
    });
  }

  for (const [idx, lesson] of course.lessons.entries()) {
    const existingLesson = store.lessons.find((l) => l.id === lesson.id);
    if (existingLesson) {
      existingLesson.title = lesson.title;
      existingLesson.type = lesson.type;
      existingLesson.orderIndex = lesson.orderIndex;
      existingLesson.lecture = lesson.lecture;
    } else {
      store.lessons.push({
        id: lesson.id,
        unitId: course.unitId,
        title: lesson.title,
        type: lesson.type,
        orderIndex: lesson.orderIndex,
        isLocked: idx !== 0,
        completedCount: 0,
        lecture: lesson.lecture,
      });
    }

    for (const ex of lesson.exercises) {
      const existingEx = store.exercises.find((e) => e.id === ex.data.id);
      const serialized = JSON.stringify(ex.data);
      if (existingEx) {
        existingEx.vocabItemId = ex.data.conceptIds[0] ?? null;
        existingEx.orderIndex = ex.orderIndex;
        existingEx.exerciseJson = serialized;
      } else {
        store.exercises.push({
          id: ex.data.id,
          lessonId: lesson.id,
          vocabItemId: ex.data.conceptIds[0] ?? null,
          orderIndex: ex.orderIndex,
          exerciseJson: serialized,
        });
      }
    }
  }

  for (const concept of course.concepts) {
    if (!store.srsCards.some((c) => c.itemId === concept.key)) {
      store.srsCards.push({
        itemId: concept.key,
        front: concept.front,
        back: concept.back,
        dueDate: nowIso,
        stability: 0,
        difficulty: 0,
        reps: 0,
        lapses: 0,
        createdAt: nowIso,
      });
    }
  }

  writeLocalStore(store);
}

let seededPromise: Promise<void> | null = null;

export async function initializeRepository(): Promise<void> {
  if (seededPromise) return seededPromise;

  seededPromise = (async () => {
    if (isTauriRuntime()) {
      await ensureDbSchema();
      const existingSubjects = await db.select().from(subjects);
      if (existingSubjects.length === 0) {
        const parsed = parseCourseBundle(JSON.stringify(STARTER_COURSE_BUNDLE));
        if (parsed.ok) {
          await saveCourseToDb(parsed.value, 1);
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
    } else {
      const store = readLocalStore();
      if (store.subjects.length === 0) {
        const parsed = parseCourseBundle(JSON.stringify(STARTER_COURSE_BUNDLE));
        if (parsed.ok) {
          saveCourseToLocalStore(parsed.value, 1);
        }
      }
    }
  })();

  return seededPromise;
}

export async function loadDashboardSnapshot(): Promise<DashboardSnapshot> {
  await initializeRepository();
  const nowIso = new Date().toISOString();

  if (isTauriRuntime()) {
    const [allSubjects, allUnits, allLessons, progressRows, dueRows, allCards, logRows] =
      await Promise.all([
        db.select().from(subjects),
        db.select().from(units).orderBy(asc(units.orderIndex)),
        db.select().from(lessons).orderBy(asc(lessons.orderIndex)),
        db.select().from(userProgress).where(eq(userProgress.id, DEFAULT_PROGRESS_ID)),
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
      progress: progressRows[0] ?? { id: DEFAULT_PROGRESS_ID, userXP: 0, streak: 0 },
      dueCardsCount: dueRows.length,
      totalCardsCount: allCards.length,
      dailyLogs: logRows,
    };
  }

  const store = readLocalStore();
  const lessonsByUnit = new Map<string, LessonRecord[]>();
  for (const lesson of [...store.lessons].sort((a, b) => a.orderIndex - b.orderIndex)) {
    const bucket = lessonsByUnit.get(lesson.unitId) ?? [];
    bucket.push(lesson);
    lessonsByUnit.set(lesson.unitId, bucket);
  }

  return {
    subjects: store.subjects,
    units: [...store.units]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((u) => ({ ...u, lessons: lessonsByUnit.get(u.id) ?? [] })),
    progress: store.userProgress,
    dueCardsCount: store.srsCards.filter((c) => c.dueDate <= nowIso).length,
    totalCardsCount: store.srsCards.length,
    dailyLogs: [...store.dailyLogs].sort((a, b) => a.studyDate.localeCompare(b.studyDate)),
  };
}

export async function loadLessonExercises(lessonId: string): Promise<Exercise[]> {
  await initializeRepository();

  const rawRows = isTauriRuntime()
    ? await db
        .select()
        .from(exercises)
        .where(eq(exercises.lessonId, lessonId))
        .orderBy(asc(exercises.orderIndex))
    : readLocalStore()
        .exercises.filter((e) => e.lessonId === lessonId)
        .sort((a, b) => a.orderIndex - b.orderIndex);

  const parsed: Exercise[] = [];
  for (const row of rawRows) {
    try {
      const json = JSON.parse(row.exerciseJson);
      const res = ExerciseSchema.safeParse(json);
      if (res.success) {
        parsed.push(res.data);
      }
    } catch {
      // Skip malformed exercise rows safely
    }
  }
  return parsed;
}

export async function recordLessonCompletion(
  lessonId: string,
  xpEarned: number
): Promise<void> {
  await initializeRepository();
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

  if (isTauriRuntime()) {
    const [targetLesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId));
    if (targetLesson) {
      await db
        .update(lessons)
        .set({
          completedCount: targetLesson.completedCount + 1,
          isLocked: false,
        })
        .where(eq(lessons.id, lessonId));

      // Unlock next lesson in the same unit
      const unitLessons = await db
        .select()
        .from(lessons)
        .where(eq(lessons.unitId, targetLesson.unitId))
        .orderBy(asc(lessons.orderIndex));

      const nextLesson = unitLessons.find((l) => l.orderIndex > targetLesson.orderIndex);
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

    return;
  }

  const store = readLocalStore();
  const targetLesson = store.lessons.find((l) => l.id === lessonId);
  if (targetLesson) {
    targetLesson.completedCount += 1;
    targetLesson.isLocked = false;
    const unitLessons = store.lessons
      .filter((l) => l.unitId === targetLesson.unitId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    const nextLesson = unitLessons.find((l) => l.orderIndex > targetLesson.orderIndex);
    if (nextLesson) {
      nextLesson.isLocked = false;
    }
  }

  const hadTodayLog = store.dailyLogs.some((d) => d.studyDate === today);
  const hadYesterdayLog = store.dailyLogs.some((d) => d.studyDate === yesterday);

  const todayLog = store.dailyLogs.find((d) => d.studyDate === today);
  if (todayLog) {
    todayLog.xpEarned += xpEarned;
    todayLog.lessonsCompleted += 1;
  } else {
    store.dailyLogs.push({ studyDate: today, xpEarned, lessonsCompleted: 1 });
  }

  store.userProgress.userXP += xpEarned;
  store.userProgress.streak = hadTodayLog
    ? Math.max(1, store.userProgress.streak)
    : hadYesterdayLog
      ? store.userProgress.streak + 1
      : 1;

  writeLocalStore(store);
}

export async function loadDueSrsCards(): Promise<SrsCardState[]> {
  await initializeRepository();
  const nowIso = new Date().toISOString();

  if (isTauriRuntime()) {
    return db
      .select()
      .from(srsCards)
      .where(lte(srsCards.dueDate, nowIso))
      .orderBy(asc(srsCards.dueDate));
  }

  const store = readLocalStore();
  return store.srsCards
    .filter((c) => c.dueDate <= nowIso)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export async function loadAllSrsCards(): Promise<SrsCardState[]> {
  await initializeRepository();

  if (isTauriRuntime()) {
    return db.select().from(srsCards).orderBy(asc(srsCards.dueDate));
  }

  return [...readLocalStore().srsCards].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export async function submitSrsReview(
  card: SrsCardState,
  rating: SrsRating
): Promise<SrsCardState> {
  await initializeRepository();
  const updated = scheduleSrsCard(card, rating, new Date());

  if (isTauriRuntime()) {
    await db
      .update(srsCards)
      .set({
        dueDate: updated.dueDate,
        stability: updated.stability,
        difficulty: updated.difficulty,
        reps: updated.reps,
        lapses: updated.lapses,
      })
      .where(eq(srsCards.itemId, card.itemId));
  } else {
    const store = readLocalStore();
    const idx = store.srsCards.findIndex((c) => c.itemId === card.itemId);
    if (idx >= 0) {
      store.srsCards[idx] = updated;
      writeLocalStore(store);
    }
  }

  return updated;
}

export async function importNormalizedCourse(
  course: NormalizedCourse
): Promise<Result<void>> {
  await initializeRepository();

  if (isTauriRuntime()) {
    const existingUnits = await db.select().from(units);
    const nextOrder = existingUnits.length + 1;
    return saveCourseToDb(course, nextOrder);
  }

  try {
    const store = readLocalStore();
    saveCourseToLocalStore(course, store.units.length + 1);
    return ok(undefined);
  } catch (e) {
    return err(`Local storage write failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}
