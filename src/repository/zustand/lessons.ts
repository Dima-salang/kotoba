import type { Exercise } from '../../domain/exercise';
import {
  getTodayDateString,
  getYesterdayDateString,
  parseExerciseRows,
} from '../helpers';
import type { KotobaLocalStore } from './store';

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
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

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

    const hadTodayLog = state.dailyLogs.some((d) => d.studyDate === today);
    const hadYesterdayLog = state.dailyLogs.some(
      (d) => d.studyDate === yesterday
    );

    const dailyLogs = hadTodayLog
      ? state.dailyLogs.map((d) =>
        d.studyDate === today
          ? {
            ...d,
            xpEarned: d.xpEarned + xpEarned,
            lessonsCompleted: d.lessonsCompleted + 1,
          }
          : d
      )
      : [
        ...state.dailyLogs,
        { studyDate: today, xpEarned, lessonsCompleted: 1 },
      ];

    const userProgress = {
      ...state.userProgress,
      userXP: state.userProgress.userXP + xpEarned,
      streak: hadTodayLog
        ? Math.max(1, state.userProgress.streak)
        : hadYesterdayLog
          ? state.userProgress.streak + 1
          : 1,
    };

    return { lessons, dailyLogs, userProgress };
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
