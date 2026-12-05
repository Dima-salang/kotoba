import { db } from '../db';
import { ensureDbSchema, isTauriRuntime } from '../db/bootstrap';
import { createSqliteRepository } from './sqlite';
import { createZustandRepository } from './zustand';
import { kotobaLocalStore } from './zustand/store';
import type { KotobaRepository } from './types';

export type {
  DailyLogRecord,
  DashboardSnapshot,
  KotobaDb,
  KotobaRepository,
  LessonRecord,
  SubjectRecord,
  UnitRecord,
  UnitWithLessons,
  UserProgressRecord,
} from './types';

export {
  createSqliteRepository,
  type SqliteRepositoryOptions,
} from './sqlite';
export { createZustandRepository } from './zustand';
export {
  createInitialLocalStoreData,
  createKotobaLocalStore,
  kotobaLocalStore,
  LOCAL_STORAGE_KEY,
  type KotobaLocalStore,
  type LocalExerciseRecord,
  type LocalStoreData,
} from './zustand/store';

export const kotobaRepository: KotobaRepository = isTauriRuntime()
  ? createSqliteRepository(db, { ensureSchema: ensureDbSchema })
  : createZustandRepository(kotobaLocalStore);
