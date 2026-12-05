import type { KotobaDb, KotobaRepository } from '../types';
import {
  importCourseToDb,
  initializeSqliteRepository,
  resetSqliteDatabase,
} from './courses';
import { loadDashboardSnapshotFromDb } from './dashboard';
import {
  loadLessonExercisesFromDb,
  recordLessonCompletionInDb,
  unlockLessonInDb,
} from './lessons';
import {
  loadAllSrsCardsFromDb,
  loadDueSrsCardsFromDb,
  submitSrsReviewInDb,
} from './srs';

export interface SqliteRepositoryOptions {
  ensureSchema?: () => Promise<void>;
}

export function createSqliteRepository(
  db: KotobaDb,
  options: SqliteRepositoryOptions = {}
): KotobaRepository {
  let initPromise: Promise<void> | null = null;

  const ensureInitialized = (): Promise<void> => {
    if (!initPromise) {
      initPromise = initializeSqliteRepository(db, options.ensureSchema);
    }
    return initPromise;
  };

  return {
    initialize: ensureInitialized,

    async loadDashboardSnapshot() {
      await ensureInitialized();
      return loadDashboardSnapshotFromDb(db);
    },

    async loadLessonExercises(lessonId) {
      await ensureInitialized();
      return loadLessonExercisesFromDb(db, lessonId);
    },

    async recordLessonCompletion(lessonId, xpEarned) {
      await ensureInitialized();
      return recordLessonCompletionInDb(db, lessonId, xpEarned);
    },

    async unlockLesson(lessonId) {
      await ensureInitialized();
      return unlockLessonInDb(db, lessonId);
    },

    async loadDueSrsCards() {
      await ensureInitialized();
      return loadDueSrsCardsFromDb(db);
    },

    async loadAllSrsCards() {
      await ensureInitialized();
      return loadAllSrsCardsFromDb(db);
    },

    async submitSrsReview(card, rating) {
      await ensureInitialized();
      return submitSrsReviewInDb(db, card, rating);
    },

    async importNormalizedCourse(course) {
      await ensureInitialized();
      return importCourseToDb(db, course);
    },

    async resetDatabase() {
      await ensureInitialized();
      await resetSqliteDatabase(db);
      initPromise = null;
      await ensureInitialized();
    },
  };
}
