import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from 'zustand/middleware';
import type { SrsCardState } from '../../services/srs';
import { DEFAULT_PROGRESS_ID } from '../helpers';
import type {
  DailyLogRecord,
  LessonRecord,
  SubjectRecord,
  UnitRecord,
  UserProgressRecord,
} from '../types';

export interface LocalExerciseRecord {
  id: string;
  lessonId: string;
  vocabItemId: string | null;
  orderIndex: number;
  exerciseJson: string;
}

export interface LocalStoreData {
  subjects: SubjectRecord[];
  units: UnitRecord[];
  lessons: LessonRecord[];
  exercises: LocalExerciseRecord[];
  srsCards: SrsCardState[];
  dailyLogs: DailyLogRecord[];
  userProgress: UserProgressRecord;
}

export type KotobaLocalStore = StoreApi<LocalStoreData>;

export const LOCAL_STORAGE_KEY = 'kotoba.store.v2';

export function createInitialLocalStoreData(): LocalStoreData {
  return {
    subjects: [],
    units: [],
    lessons: [],
    exercises: [],
    srsCards: [],
    dailyLogs: [],
    userProgress: { id: DEFAULT_PROGRESS_ID, userXP: 0, streak: 0 },
  };
}

export function createKotobaLocalStore(
  storage?: StateStorage | null
): KotobaLocalStore {
  if (!storage) {
    return createStore<LocalStoreData>()(createInitialLocalStoreData);
  }

  return createStore<LocalStoreData>()(
    persist(createInitialLocalStoreData, {
      name: LOCAL_STORAGE_KEY,
      storage: createJSONStorage(() => storage),
    })
  );
}

export const kotobaLocalStore: KotobaLocalStore = createKotobaLocalStore(
  typeof window !== 'undefined' ? window.localStorage : null
);
