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
    const lessonId = `${unitId}-${slugify(lesson.title)}`;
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