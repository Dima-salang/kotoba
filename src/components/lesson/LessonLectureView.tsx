import { BookOpen, Lightbulb, Play, X } from 'lucide-react';
import type { LessonLecture } from '../../domain/import-schema';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface LessonLectureViewProps {
  lecture: LessonLecture;
  exerciseCount: number;
  isMidLesson?: boolean;
  onStartExercises: () => void;
  onExit: () => void;
}

export function LessonLectureView({
  lecture,
  exerciseCount,
  isMidLesson = false,
  onStartExercises,
  onExit,
}: LessonLectureViewProps) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="w-full max-w-3xl mx-auto px-5 pt-6 pb-3 flex items-center justify-between gap-4">
        <Button variant="ghost" size="sm" onClick={onExit} aria-label="Exit lesson">
          <X size={22} />
        </Button>
        <Badge variant="accent">
          <BookOpen size={14} />
          LESSON LECTURE
        </Badge>
        <Badge variant="neutral">{exerciseCount} exercises</Badge>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-5 pt-4 pb-28 space-y-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-black leading-snug mb-2">
            {lecture.title}
          </h1>
          <p className="text-base font-semibold text-slate-600 dark:text-slate-300">
            {lecture.summary}
          </p>
        </div>

        <div className="space-y-3">
          {lecture.items.map((item, idx) => (
            <Card key={`${item.term}-${idx}`} className="p-4">
              <div
                className={`grid grid-cols-1 gap-2 sm:gap-4 items-center ${
                  item.subtitle ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                }`}
              >
                <div className="text-xl font-black text-slate-900 dark:text-white">
                  {item.term}
                </div>
                {item.subtitle && (
                  <div>
                    <Badge variant="accent">{item.subtitle}</Badge>
                  </div>
                )}
                <div className="text-base font-extrabold text-slate-700 dark:text-slate-200">
                  {item.meaning}
                </div>
              </div>
              {item.note && (
                <p className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400">
                  {item.note}
                </p>
              )}
            </Card>
          ))}
        </div>

        {lecture.tip && (
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-100 dark:bg-amber-950/50 border-2 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200">
            <Lightbulb size={22} className="text-duo-orange shrink-0 mt-0.5" />
            <div className="text-sm font-bold">{lecture.tip}</div>
          </div>
        )}
      </main>

      <footer className="fixed bottom-0 inset-x-0 z-20 border-t-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4">
        <div className="max-w-2xl mx-auto flex justify-end">
          <Button
            size="lg"
            variant="success"
            onClick={onStartExercises}
            className="w-full sm:w-auto"
          >
            <Play size={18} className="fill-current" />
            {isMidLesson ? 'BACK TO EXERCISES' : 'START EXERCISES'}
          </Button>
        </div>
      </footer>
    </div>
  );
}
