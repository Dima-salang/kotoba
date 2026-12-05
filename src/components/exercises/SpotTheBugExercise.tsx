import { useEffect, useState } from 'react';
import type { SpotTheBugSchema } from '../../domain/exercise';
import type { z } from 'zod';
import { AnnotatedToken } from '../ui/AnnotatedToken';
import type { ExerciseComponentProps } from './types';

type SpotTheBugExercise = z.infer<typeof SpotTheBugSchema>;

export function SpotTheBugExercise({
  exercise,
  submitted,
  onStateChange,
}: ExerciseComponentProps<SpotTheBugExercise>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(null);
  }, [exercise.id]);

  useEffect(() => {
    const bugSegment = exercise.segments.find((s) => s.isBug);
    onStateChange(selectedId !== null, () => {
      const picked = exercise.segments.find((s) => s.id === selectedId);
      return {
        correct: Boolean(picked?.isBug),
        correctAnswerLabel: bugSegment
          ? `Replace "${bugSegment.text}" with "${exercise.fixText}"`
          : exercise.fixText,
      };
    });
  }, [selectedId, exercise, onStateChange]);

  const isMultiline = exercise.layout === 'multiline';

  return (
    <div>
      <div
        className={
          isMultiline
            ? 'flex flex-col gap-1.5 p-4 rounded-2xl bg-slate-900 text-slate-100 font-mono text-sm border-2 border-slate-800'
            : 'flex flex-wrap gap-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700'
        }
        role="radiogroup"
        aria-label={exercise.prompt}
      >
        {exercise.segments.map((seg) => {
          const isSelected = selectedId === seg.id;
          let stateClass = isMultiline
            ? 'border-transparent hover:bg-white/10'
            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100';

          if (submitted) {
            if (seg.isBug) {
              stateClass =
                'border-duo-green bg-lime-100 dark:bg-lime-950/70 text-lime-900 dark:text-lime-200';
            } else if (isSelected) {
              stateClass =
                'border-duo-red bg-rose-100 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200';
            }
          } else if (isSelected) {
            stateClass =
              'border-duo-blue bg-sky-100 dark:bg-sky-950/70 text-sky-900 dark:text-sky-100';
          }

          return (
            <button
              key={seg.id}
              type="button"
              disabled={submitted}
              role="radio"
              aria-checked={isSelected}
              onClick={() => setSelectedId(seg.id)}
              className={`px-3 py-1.5 rounded-xl border-2 font-bold text-left transition-all cursor-pointer ${stateClass}`}
            >
              <AnnotatedToken token={{ text: seg.text, annotation: seg.annotation }} />
            </button>
          );
        })}
      </div>

      {submitted && (
        <div className="mt-3.5 px-4 py-2.5 rounded-2xl bg-lime-100 dark:bg-lime-950/60 text-lime-900 dark:text-lime-200 font-extrabold text-sm">
          Fix: {exercise.fixText}
        </div>
      )}
    </div>
  );
}
