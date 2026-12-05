import { ExerciseSchema, type Exercise } from '../domain/exercise';
import {
  LessonLectureSchema,
  type LessonLecture,
} from '../domain/import-schema';

export const DEFAULT_PROGRESS_ID = 'default-user';

export function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getYesterdayDateString(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function parseLectureJson(
  raw: string | null | undefined
): LessonLecture | null {
  if (!raw) return null;
  try {
    const parsed = LessonLectureSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function parseExerciseRows(
  rawRows: Array<{ exerciseJson: string }>
): Exercise[] {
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
