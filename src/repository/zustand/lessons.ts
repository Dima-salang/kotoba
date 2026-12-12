import type { Exercise } from '../../domain/exercise';
import { parseExerciseRows } from '../helpers';
import type { KotobaLocalStore } from './store';
import { buildUserProgressUpdate } from './user';

export function loadLessonExercisesFromStore(
  store: KotobaLocalStore,
  lessonId: string
): Exercise[] {
  const rawRows = store
    .getState()
    .exercises.filter((e) => e.lessonId === lessonId)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  return parseExerciseRows(rawRows);
}

export function recordLessonCompletionInStore(
  store: KotobaLocalStore,
  lessonId: string,
  xpEarned: number
): void {
  store.setState((state) => {
    let lessons = state.lessons;
    const targetLesson = state.lessons.find((l) => l.id === lessonId);

    if (targetLesson) {
      const unitLessons = state.lessons
        .filter((l) => l.unitId === targetLesson.unitId)
        .sort((a, b) => a.orderIndex - b.orderIndex);
      const nextLesson = unitLessons.find(
        (l) => l.orderIndex > targetLesson.orderIndex
      );

      lessons = state.lessons.map((l) => {
        if (l.id === lessonId) {
          return {
            ...l,
            completedCount: l.completedCount + 1,
            isLocked: false,
          };
        }
        if (nextLesson && l.id === nextLesson.id) {
          return { ...l, isLocked: false };
        }
        return l;
      });
    }

    return {
      lessons,
      ...buildUserProgressUpdate(state, xpEarned, 1),
    };
  });
}

// unlock lesson
export function unlockLessonInStore(
  store: KotobaLocalStore,
  lessonId: string
): void {
  store.setState((state) => {
    const lessons = state.lessons.map((l) => {
      if (l.id === lessonId) {
        return { ...l, isLocked: false };
      }
      return l;
    });
    return { lessons };
  });
}
