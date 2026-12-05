import { STARTER_COURSE_BUNDLE } from '../../data/starter-course';
import { err, ok, type Result } from '../../lib/result';
import {
  parseCourseBundle,
  type NormalizedCourse,
} from '../../services/course-importer';
import {
  createInitialLocalStoreData,
  type KotobaLocalStore,
} from './store';

export function saveCourseToLocalStore(
  store: KotobaLocalStore,
  course: NormalizedCourse,
  unitOrderIndex: number
): void {
  const nowIso = new Date().toISOString();

  store.setState((state) => {
    const subjects = state.subjects.some((s) => s.id === course.subjectId)
      ? state.subjects.map((s) =>
          s.id === course.subjectId ? { ...s, title: course.subject } : s
        )
      : [...state.subjects, { id: course.subjectId, title: course.subject }];

    const units = state.units.some((u) => u.id === course.unitId)
      ? state.units.map((u) =>
          u.id === course.unitId
            ? {
                ...u,
                subjectId: course.subjectId,
                title: course.title,
                description: course.description,
                icon: course.icon,
              }
            : u
        )
      : [
          ...state.units,
          {
            id: course.unitId,
            subjectId: course.subjectId,
            orderIndex: unitOrderIndex,
            title: course.title,
            description: course.description,
            icon: course.icon,
          },
        ];

    const lessons = [...state.lessons];
    const exercises = [...state.exercises];
    const existingUnitLessons = lessons.filter((l) => l.unitId === course.unitId);
    const unitWasEmpty = existingUnitLessons.length === 0;
    let nextOrderIndex =
      existingUnitLessons.reduce((max, l) => Math.max(max, l.orderIndex), 0) + 1;

    for (const [idx, lesson] of course.lessons.entries()) {
      const existingLessonIdx = lessons.findIndex((l) => l.id === lesson.id);
      if (existingLessonIdx >= 0) {
        lessons[existingLessonIdx] = {
          ...lessons[existingLessonIdx],
          title: lesson.title,
          type: lesson.type,
          lecture: lesson.lecture,
        };
      } else {
        lessons.push({
          id: lesson.id,
          unitId: course.unitId,
          title: lesson.title,
          type: lesson.type,
          orderIndex: nextOrderIndex++,
          isLocked: unitWasEmpty ? idx !== 0 : true,
          completedCount: 0,
          lecture: lesson.lecture,
        });
      }

      for (const ex of lesson.exercises) {
        const serialized = JSON.stringify(ex.data);
        const vocabItemId = ex.data.conceptIds[0] ?? null;
        const existingExIdx = exercises.findIndex((e) => e.id === ex.data.id);
        if (existingExIdx >= 0) {
          exercises[existingExIdx] = {
            ...exercises[existingExIdx],
            vocabItemId,
            orderIndex: ex.orderIndex,
            exerciseJson: serialized,
          };
        } else {
          exercises.push({
            id: ex.data.id,
            lessonId: lesson.id,
            vocabItemId,
            orderIndex: ex.orderIndex,
            exerciseJson: serialized,
          });
        }
      }
    }

    const srsCards = [...state.srsCards];
    for (const concept of course.concepts) {
      if (!srsCards.some((c) => c.itemId === concept.key)) {
        srsCards.push({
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

    return { subjects, units, lessons, exercises, srsCards };
  });
}

export async function initializeZustandRepository(
  store: KotobaLocalStore
): Promise<void> {
  if (store.getState().subjects.length === 0) {
    const parsed = parseCourseBundle(JSON.stringify(STARTER_COURSE_BUNDLE));
    if (parsed.ok) {
      saveCourseToLocalStore(store, parsed.value, 1);
    }
  }
}

export async function importCourseToLocalStore(
  store: KotobaLocalStore,
  course: NormalizedCourse
): Promise<Result<void>> {
  try {
    const nextOrder = store.getState().units.length + 1;
    saveCourseToLocalStore(store, course, nextOrder);
    return ok(undefined);
  } catch (e) {
    return err(
      `Local storage write failed: ${e instanceof Error ? e.message : String(e)}`
    );
  }
}

export function resetZustandStore(store: KotobaLocalStore): void {
  store.setState(createInitialLocalStoreData());
}
