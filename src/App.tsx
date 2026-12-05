import { useCallback, useEffect, useState } from 'react';
import { AppShell, type AppTab } from './components/layout/AppShell';
import { LessonRunner } from './components/lesson/LessonRunner';
import { Card } from './components/ui/Card';
import { ImportView } from './components/views/ImportView';
import { LearnView } from './components/views/LearnView';
import { ReviewView } from './components/views/ReviewView';
import { SettingsView } from './components/views/SettingsView';
import { StatsView } from './components/views/StatsView';
import {
  kotobaRepository,
  type DashboardSnapshot,
  type LessonRecord,
} from './repository';

const THEME_STORAGE_KEY = 'kotoba.theme';

function getInitialTheme(): 'light' | 'dark' {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function App() {
  const [tab, setTab] = useState<AppTab>('learn');
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [activeLesson, setActiveLesson] = useState<LessonRecord | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const refreshDashboard = useCallback(async () => {
    const next = await kotobaRepository.loadDashboardSnapshot();
    setSnapshot(next);
  }, []);

  const handleUnlockLesson = useCallback(
    async (lessonId: string) => {
      await kotobaRepository.unlockLesson(lessonId);
      await refreshDashboard();
    },
    [refreshDashboard]
  );

  useEffect(() => {
    void refreshDashboard();
  }, [refreshDashboard]);

  if (activeLesson) {
    return (
      <LessonRunner
        lesson={activeLesson}
        onExit={() => setActiveLesson(null)}
        onCompleted={() => {
          setActiveLesson(null);
          void refreshDashboard();
        }}
      />
    );
  }

  return (
    <AppShell
      activeTab={tab}
      onTabChange={setTab}
      userXP={snapshot?.progress.userXP ?? 0}
      streak={snapshot?.progress.streak ?? 0}
      dueCardsCount={snapshot?.dueCardsCount ?? 0}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
    >
      {!snapshot ? (
        <Card>Loading Kotoba...</Card>
      ) : (
        <>
          {tab === 'learn' && (
            <LearnView
              subjects={snapshot.subjects}
              units={snapshot.units}
              onStartLesson={setActiveLesson}
              onUnlockLesson={handleUnlockLesson}
              onGoToImport={() => setTab('import')}
            />
          )}
          {tab === 'review' && (
            <ReviewView onReviewsUpdated={() => void refreshDashboard()} />
          )}
          {tab === 'import' && (
            <ImportView
              onImported={() => {
                void refreshDashboard();
                setTab('learn');
              }}
            />
          )}
          {tab === 'stats' && (
            <StatsView
              progress={snapshot.progress}
              dueCardsCount={snapshot.dueCardsCount}
              dailyLogs={snapshot.dailyLogs}
            />
          )}
          {tab === 'settings' && (
            <SettingsView
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              onDatabaseReset={refreshDashboard}
            />
          )}
        </>
      )}
    </AppShell>
  );
}

export default App;
