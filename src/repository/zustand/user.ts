import { getTodayDateString, getYesterdayDateString } from '../helpers';
import type { KotobaLocalStore, LocalStoreData } from './store';

export function buildUserProgressUpdate(
  state: LocalStoreData,
  xpEarned: number,
  lessonsCompleted = 1
): Pick<LocalStoreData, 'dailyLogs' | 'userProgress'> {
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();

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
              lessonsCompleted: d.lessonsCompleted + lessonsCompleted,
            }
          : d
      )
    : [
        ...state.dailyLogs,
        { studyDate: today, xpEarned, lessonsCompleted },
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

  return { dailyLogs, userProgress };
}

export function recordUserProgressInStore(
  store: KotobaLocalStore,
  xpEarned: number,
  lessonsCompleted = 1
): void {
  store.setState((state) =>
    buildUserProgressUpdate(state, xpEarned, lessonsCompleted)
  );
}
