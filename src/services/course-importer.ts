import { exercises, lessons, srsCards, subjects, units } from '../db/schema';
import type { KotobaDb } from '../repository/types';
import type { Exercise } from '../domain/exercise';
import {
  LlmCourseBundleSchema,
  type ConceptSeed,
  type LessonLecture,
} from '../domain/import-schema';
import { err, ok, type Result } from '../lib/result';
import { normalizeExercise } from './exercise-normalizer';

export interface NormalizedCourse {
  unitId: string;
  subjectId: string;
  subject: string;
  title: string;
  description: string | null;
  icon: string | null;
  lessons: Array<{
    id: string;
    title: string;
    type: string;
    orderIndex: number;
    lecture: LessonLecture;
    exercises: Array<{ orderIndex: number; data: Exercise }>;
  }>;
  concepts: ConceptSeed[];
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || crypto.randomUUID().slice(0, 8)
  );
}

function stripCodeFences(rawText: string): string {
  return rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
}

/** Step 1: Parse & validate raw LLM text into a clean NormalizedCourse (no DB side effects) */
export function parseCourseBundle(rawInput: string): Result<NormalizedCourse> {
  let jsonUnknown: unknown;
  try {
    jsonUnknown = JSON.parse(stripCodeFences(rawInput));
  } catch (e) {
    return err(`Invalid JSON syntax: ${e instanceof Error ? e.message : String(e)}`);
  }

  const parsed = LlmCourseBundleSchema.safeParse(jsonUnknown);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return err(`Schema error at "${issue.path.join('.')}": ${issue.message}`);
  }

  const bundle = parsed.data;
  const subjectId = slugify(bundle.subject);
  const unitId = `${subjectId}-${slugify(bundle.unitTitle)}`;
  const conceptMap = new Map<string, ConceptSeed>();
  const normalizedLessons: NormalizedCourse['lessons'] = [];

  for (const [lessonIdx, lesson] of bundle.lessons.entries()) {
    const lessonId = `${unitId}-l${lessonIdx + 1}`;
    const normalizedExercises: Array<{ orderIndex: number; data: Exercise }> = [];

    for (const [exIdx, rawEx] of lesson.exercises.entries()) {
      const exerciseId = `${lessonId}-ex${exIdx + 1}`;
      const result = normalizeExercise(rawEx, exerciseId);
      if (!result.ok) return result;

      for (const concept of rawEx.concepts) {
        conceptMap.set(concept.key, concept);
      }

      normalizedExercises.push({ orderIndex: exIdx + 1, data: result.value });
    }

    normalizedLessons.push({
      id: lessonId,
      title: lesson.title,
      type: lesson.type,
      orderIndex: lessonIdx + 1,
      lecture: lesson.lecture,
      exercises: normalizedExercises,
    });
  }

  return ok({
    unitId,
    subjectId,
    subject: bundle.subject,
    title: bundle.unitTitle,
    description: bundle.unitDescription ?? null,
    icon: bundle.unitIcon ?? null,
    lessons: normalizedLessons,
    concepts: Array.from(conceptMap.values()),
  });
}

/** Step 2: Persist a validated NormalizedCourse into SQLite */
export async function saveCourseToDb(
  db: KotobaDb,
  course: NormalizedCourse,
  unitOrderIndex: number
): Promise<Result<void>> {
  try {
    const nowIso = new Date().toISOString();

    await db
      .insert(subjects)
      .values({
        id: course.subjectId,
        title: course.subject,
      })
      .onConflictDoUpdate({
        target: subjects.id,
        set: {
          title: course.subject,
        },
      });

    await db
      .insert(units)
      .values({
        id: course.unitId,
        subjectId: course.subjectId,
        orderIndex: unitOrderIndex,
        title: course.title,
        description: course.description,
        icon: course.icon,
      })
      .onConflictDoUpdate({
        target: units.id,
        set: {
          subjectId: course.subjectId,
          title: course.title,
          description: course.description,
          icon: course.icon,
        },
      });

    for (const [idx, lesson] of course.lessons.entries()) {
      const lectureJson = JSON.stringify(lesson.lecture);
      await db
        .insert(lessons)
        .values({
          id: lesson.id,
          unitId: course.unitId,
          title: lesson.title,
          type: lesson.type,
          orderIndex: lesson.orderIndex,
          isLocked: idx !== 0, // Unlock the first lesson automatically
          lectureJson,
        })
        .onConflictDoUpdate({
          target: lessons.id,
          set: {
            title: lesson.title,
            type: lesson.type,
            orderIndex: lesson.orderIndex,
            lectureJson,
          },
        });

      for (const ex of lesson.exercises) {
        await db
          .insert(exercises)
          .values({
            id: ex.data.id,
            lessonId: lesson.id,
            vocabItemId: ex.data.conceptIds[0] ?? null,
            orderIndex: ex.orderIndex,
            exerciseJson: JSON.stringify(ex.data),
          })
          .onConflictDoUpdate({
            target: exercises.id,
            set: {
              vocabItemId: ex.data.conceptIds[0] ?? null,
              orderIndex: ex.orderIndex,
              exerciseJson: JSON.stringify(ex.data),
            },
          });
      }
    }

    for (const concept of course.concepts) {
      await db
        .insert(srsCards)
        .values({
          itemId: concept.key,
          front: concept.front,
          back: concept.back,
          dueDate: nowIso,
          stability: 0,
          difficulty: 0,
          reps: 0,
          lapses: 0,
          createdAt: nowIso,
        })
        .onConflictDoNothing(); // Never overwrite existing FSRS intervals
    }

    return ok(undefined);
  } catch (e) {
    return err(`Database write failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}