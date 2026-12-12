import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from '../db/schema';
import type { Exercise } from '../domain/exercise';
import type { LessonLecture } from '../domain/import-schema';
import type { Result } from '../lib/result';
import type { NormalizedCourse } from '../services/course-importer';
import type { SrsCardState, SrsRating } from '../services/srs';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type KotobaDb = BaseSQLiteDatabase<'async' | 'sync', any, typeof schema>;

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
  userLevel: number;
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

export interface KotobaRepository {
  initialize(): Promise<void>;
  loadDashboardSnapshot(): Promise<DashboardSnapshot>;
  loadLessonExercises(lessonId: string): Promise<Exercise[]>;
  recordLessonCompletion(lessonId: string, xpEarned: number): Promise<void>;
  unlockLesson(lessonId: string): Promise<void>;
  loadDueSrsCards(): Promise<SrsCardState[]>;
  loadAllSrsCards(): Promise<SrsCardState[]>;
  submitSrsReview(card: SrsCardState, rating: SrsRating): Promise<SrsCardState>;
  importNormalizedCourse(course: NormalizedCourse): Promise<Result<void>>;
  resetDatabase(): Promise<void>;
}
