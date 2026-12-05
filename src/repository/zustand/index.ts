import type { KotobaRepository } from '../types';
import {
  importCourseToLocalStore,
  initializeZustandRepository,
  resetZustandStore,
} from './courses';
import { loadDashboardSnapshotFromStore } from './dashboard';
import {
  loadLessonExercisesFromStore,
  recordLessonCompletionInStore,
  unlockLessonInStore,
} from './lessons';
import {
  loadAllSrsCardsFromStore,
  loadDueSrsCardsFromStore,
  submitSrsReviewInStore,
} from './srs';
import type { KotobaLocalStore } from './store';

export function createZustandRepository(
  store: KotobaLocalStore
): KotobaRepository {
  let initPromise: Promise<void> | null = null;

  const ensureInitialized = (): Promise<void> => {
    if (!initPromise) {
      initPromise = initializeZustandRepository(store);
    }
    return initPromise;
  };

  return {
    initialize: ensureInitialized,

    async loadDashboardSnapshot() {
      await ensureInitialized();
      return loadDashboardSnapshotFromStore(store);
    },

    async loadLessonExercises(lessonId) {
      await ensureInitialized();
      return loadLessonExercisesFromStore(store, lessonId);
    },

    async recordLessonCompletion(lessonId, xpEarned) {
      await ensureInitialized();
      recordLessonCompletionInStore(store, lessonId, xpEarned);
    },

    async unlockLesson(lessonId) {
      await ensureInitialized();
      unlockLessonInStore(store, lessonId);
    },

    async loadDueSrsCards() {
      await ensureInitialized();
      return loadDueSrsCardsFromStore(store);
    },

    async loadAllSrsCards() {
      await ensureInitialized();
      return loadAllSrsCardsFromStore(store);
    },

    async submitSrsReview(card, rating) {
      await ensureInitialized();
      return submitSrsReviewInStore(store, card, rating);
    },

    async importNormalizedCourse(course) {
      await ensureInitialized();
      return importCourseToLocalStore(store, course);
    },

    async resetDatabase() {
      resetZustandStore(store);
      initPromise = null;
      await ensureInitialized();
    },
  };
}
