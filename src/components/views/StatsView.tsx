import { useEffect, useState } from 'react';
import { Calendar, Flame, Layers, Zap } from 'lucide-react';
import {
  kotobaRepository,
  type DailyLogRecord,
  type UserProgressRecord,
} from '../../repository';
import type { SrsCardState } from '../../services/srs';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

interface StatsViewProps {
  progress: UserProgressRecord;
  dueCardsCount: number;
  dailyLogs: DailyLogRecord[];
}

export function StatsView({ progress, dueCardsCount, dailyLogs }: StatsViewProps) {
  const [cards, setCards] = useState<SrsCardState[]>([]);

  useEffect(() => {
    void kotobaRepository.loadAllSrsCards().then(setCards);
  }, [dueCardsCount]);

  const nowIso = new Date().toISOString();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black mb-1">Progress & SRS Deck</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track daily XP, study streaks, and spaced-repetition card maturity.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <div className="flex items-center gap-2 text-duo-blue font-extrabold text-sm">
            <Zap size={18} />
            <span>Total XP</span>
          </div>
          <div className="text-3xl font-black mt-1.5">{progress.userXP}</div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-duo-orange font-extrabold text-sm">
            <Flame size={18} />
            <span>Streak</span>
          </div>
          <div className="text-3xl font-black mt-1.5">{progress.streak}d</div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-duo-green font-extrabold text-sm">
            <Layers size={18} />
            <span>SRS Cards</span>
          </div>
          <div className="text-3xl font-black mt-1.5">
            {cards.length}
            <span className="text-sm font-bold text-slate-500 dark:text-slate-400 ml-2">
              ({dueCardsCount} due)
            </span>
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex items-center gap-2 mb-3">
          <Calendar size={18} className="text-duo-blue" />
          <h2 className="text-lg font-extrabold">Recent Activity</h2>
        </div>
        {dailyLogs.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Complete a lesson to record your first daily study log.
          </p>
        ) : (
          <div className="space-y-2">
            {[...dailyLogs].reverse().slice(0, 7).map((log) => (
              <div
                key={log.studyDate}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/70"
              >
                <span className="font-bold text-sm">{log.studyDate}</span>
                <div className="flex gap-2">
                  <Badge variant="accent">+{log.xpEarned} XP</Badge>
                  <Badge variant="success">{log.lessonsCompleted} lesson(s)</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-lg font-extrabold mb-3">Concept Cards</h2>
        {cards.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No SRS cards yet.</p>
        ) : (
          <div className="space-y-2">
            {cards.map((card) => {
              const isDue = card.dueDate <= nowIso;
              return (
                <div
                  key={card.itemId}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border-2 border-slate-100 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="font-extrabold">{card.front}</div>
                    <div className="text-sm text-slate-500 dark:text-slate-400">
                      {card.back}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Badge variant="neutral">{card.reps} reps</Badge>
                    <Badge variant={isDue ? 'warning' : 'success'}>
                      {isDue ? 'Due' : 'Scheduled'}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
