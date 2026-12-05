import type { DashboardSnapshot, LessonRecord } from '../types';
import type { KotobaLocalStore } from './store';

export function loadDashboardSnapshotFromStore(
  store: KotobaLocalStore
): DashboardSnapshot {
  const state = store.getState();
  const nowIso = new Date().toISOString();

  const lessonsByUnit = new Map<string, LessonRecord[]>();
  for (const lesson of [...state.lessons].sort(
    (a, b) => a.orderIndex - b.orderIndex
  )) {
    const bucket = lessonsByUnit.get(lesson.unitId) ?? [];
    bucket.push(lesson);
    lessonsByUnit.set(lesson.unitId, bucket);
  }

  return {
    subjects: state.subjects,
    units: [...state.units]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((u) => ({ ...u, lessons: lessonsByUnit.get(u.id) ?? [] })),
    progress: state.userProgress,
    dueCardsCount: state.srsCards.filter((c) => c.dueDate <= nowIso).length,
    totalCardsCount: state.srsCards.length,
    dailyLogs: [...state.dailyLogs].sort((a, b) =>
      a.studyDate.localeCompare(b.studyDate)
    ),
  };
}
