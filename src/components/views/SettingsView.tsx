import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Moon, RotateCcw, Sun } from 'lucide-react';
import { kotobaRepository } from '../../repository';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface SettingsViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onDatabaseReset: () => Promise<void>;
}

export function SettingsView({
  theme,
  onToggleTheme,
  onDatabaseReset,
}: SettingsViewProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleConfirmReset = async () => {
    setResetting(true);
    setStatusMessage(null);
    try {
      await kotobaRepository.resetDatabase();
      await onDatabaseReset();
      setConfirmingReset(false);
      setStatusMessage({
        kind: 'success',
        text: 'Database has been reset and starter courses were restored.',
      });
    } catch (e) {
      setStatusMessage({
        kind: 'error',
        text: `Failed to reset database: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Settings</h1>
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          Manage your app preferences and local database.
        </p>
      </div>

      <Card className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-base font-extrabold">Appearance</h2>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            Current theme: {theme === 'light' ? 'Light' : 'Dark'}
          </p>
        </div>
        <Button variant="secondary" onClick={onToggleTheme}>
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          <span>Switch to {theme === 'light' ? 'Dark' : 'Light'}</span>
        </Button>
      </Card>

      <Card className="border-rose-200 dark:border-rose-900/60 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-duo-red shrink-0">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-rose-700 dark:text-rose-400">
              Reset Database
            </h2>
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 mt-1">
              Warning: resetting the database permanently deletes all imported courses,
              lesson completions, XP, streak, daily logs, and SRS review history, then
              restores the starter courses.
            </p>
          </div>
        </div>

        {!confirmingReset ? (
          <div>
            <Button
              variant="danger"
              onClick={() => {
                setStatusMessage(null);
                setConfirmingReset(true);
              }}
            >
              <RotateCcw size={16} />
              <span>Reset Database</span>
            </Button>
          </div>
        ) : (
          <div className="p-4 rounded-2xl border-2 border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 space-y-3">
            <p className="text-sm font-extrabold text-rose-800 dark:text-rose-200">
              Are you sure you want to reset the database? This action cannot be undone.
            </p>
            <div className="flex items-center gap-2.5 flex-wrap">
              <Button
                variant="danger"
                disabled={resetting}
                onClick={() => void handleConfirmReset()}
              >
                <RotateCcw size={16} />
                <span>{resetting ? 'Resetting...' : 'Yes, reset everything'}</span>
              </Button>
              <Button
                variant="secondary"
                disabled={resetting}
                onClick={() => setConfirmingReset(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {statusMessage && (
          <div
            className={`flex items-center gap-2 text-sm font-bold px-3.5 py-2.5 rounded-xl border ${
              statusMessage.kind === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {statusMessage.kind === 'success' ? (
              <CheckCircle2 size={16} />
            ) : (
              <AlertTriangle size={16} />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}
      </Card>
    </div>
  );
}
