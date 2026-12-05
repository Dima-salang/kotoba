import type { ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  Flame,
  Layers,
  Moon,
  Settings,
  Sun,
  Upload,
  Zap,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export type AppTab = 'learn' | 'review' | 'import' | 'stats' | 'settings';

interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  userXP: number;
  streak: number;
  dueCardsCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof BookOpen }> = [
  { id: 'learn', label: 'Learn', icon: BookOpen },
  { id: 'review', label: 'Review', icon: Layers },
  { id: 'import', label: 'Import', icon: Upload },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  activeTab,
  onTabChange,
  userXP,
  streak,
  dueCardsCount,
  theme,
  onToggleTheme,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 grid grid-cols-1 md:grid-cols-[240px_1fr] pb-20 md:pb-0">
      {/* Desktop Sidebar / Mobile Bottom Nav */}
      <aside className="fixed bottom-0 inset-x-0 z-30 md:sticky md:top-0 md:h-screen bg-white dark:bg-slate-900 border-t-2 md:border-t-0 md:border-r-2 border-slate-200 dark:border-slate-800 px-3 py-2 md:px-4 md:py-6 flex md:flex-col gap-2 md:gap-6">
        <div className="hidden md:flex items-center gap-3 px-2">
          <div className="w-10 h-10 rounded-2xl bg-duo-green border-b-4 border-duo-green-lip text-white grid place-items-center font-black text-xl shadow-xs">
            言
          </div>
          <span className="text-2xl font-black tracking-tight text-duo-green">
            kotoba
          </span>
        </div>

        <nav
          className="flex md:flex-col justify-around md:justify-start gap-1.5 flex-1"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col md:flex-row items-center md:justify-between gap-1 md:gap-3 px-3 py-2 md:px-3.5 md:py-3 rounded-2xl font-extrabold text-xs md:text-sm uppercase tracking-wider transition-all cursor-pointer border-2 ${
                  isActive
                    ? 'bg-sky-50 dark:bg-sky-950/60 text-duo-blue border-sky-300 dark:border-sky-700'
                    : 'text-slate-500 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="flex flex-col md:flex-row items-center gap-1 md:gap-3">
                  <Icon size={20} strokeWidth={2.4} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'review' && dueCardsCount > 0 && (
                  <Badge variant={isActive ? 'accent' : 'warning'}>{dueCardsCount}</Badge>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Column */}
      <div className="flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 px-5 md:px-8 py-3.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b-2 border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 font-extrabold text-sm">
              <Flame size={16} className="fill-duo-orange text-duo-orange" />
              <span>{streak}</span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 font-extrabold text-sm">
              <Zap size={16} className="fill-duo-blue text-duo-blue" />
              <span>{userXP} XP</span>
            </div>

            {dueCardsCount > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onTabChange('review')}
              >
                {dueCardsCount} due
              </Button>
            )}
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </Button>
        </header>

        <main className="w-full max-w-4xl mx-auto px-5 md:px-8 py-7 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
