import { eq } from 'drizzle-orm';
import { STARTER_COURSE_BUNDLE } from '../../data/starter-course';
import { exercises, lessons, srsCards, subjects, units, userProgress } from '../../db/schema';
import { err, ok, type Result } from '../../lib/result';
import {
  parseCourseBundle,
  type NormalizedCourse,
} from '../../services/course-importer';
import { DEFAULT_PROGRESS_ID } from '../helpers';
import type { KotobaDb } from '../types';
import { readdir, readFile } from 'node:fs/promises';
import { Glob, BunFile } from 'bun';
import { join } from 'node:path';

export async function saveCourseToDb(
  db: KotobaDb,
  course: NormalizedCourse,
  unitOrderIndex: number
): Promise<Result<void>> {
  try {
    const nowIso = new Date().toISOString();

    // insert subjects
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

    // insert units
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

    // insert lessons and exercises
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

    // insert concepts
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

export async function initializeSqliteRepository(
  db: KotobaDb,
  ensureSchema?: () => Promise<void>
): Promise<void> {
  if (ensureSchema) {
    await ensureSchema();
  }

  const existingSubjects = await db.select().from(subjects);
  if (existingSubjects.length === 0) {
    // import all the json files
    await importStarterCourses(db);
  }

  const existingProgress = await db
    .select()
    .from(userProgress)
    .where(eq(userProgress.id, DEFAULT_PROGRESS_ID));
  if (existingProgress.length === 0) {
    await db.insert(userProgress).values({
      id: DEFAULT_PROGRESS_ID,
      userXP: 0,
      streak: 0,
    });
  }
}

export async function importCourseToDb(
  db: KotobaDb,
  course: NormalizedCourse
): Promise<Result<void>> {
  const existingUnits = await db.select().from(units);
  const nextOrder = existingUnits.length + 1;
  return saveCourseToDb(db, course, nextOrder);
}


async function importStarterCourses(db: KotobaDb): Promise<Result<void>> {
  // read all json files in the starter course folder
  const STARTER_COURSE_BUNDLE_PATH = join(import.meta.dir, 'data/starter-course');
  const glob = new Glob('*json');
  const jsonFiles = await Array.fromAsync(glob.scan({ cwd: STARTER_COURSE_BUNDLE_PATH }))
  await Promise.all(
    jsonFiles.map(async (file) => {
      const courseData = await Bun.file(join(STARTER_COURSE_BUNDLE_PATH, file)).json();
      const parsedCourse = parseCourseBundle(JSON.stringify(courseData));
      if (parsedCourse.ok) {
        await saveCourseToDb(db, parsedCourse.value, 1);
      }
    })
  );
  return ok(undefined);
}