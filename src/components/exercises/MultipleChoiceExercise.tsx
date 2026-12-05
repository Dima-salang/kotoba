import { useEffect, useState } from 'react';
import type { MultipleChoiceSchema } from '../../domain/exercise';
import type { z } from 'zod';
import type { ExerciseComponentProps } from './types';

type MultipleChoiceExercise = z.infer<typeof MultipleChoiceSchema>;

export function MultipleChoiceExercise({
  exercise,
  submitted,
  onStateChange,
}: ExerciseComponentProps<MultipleChoiceExercise>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(null);
  }, [exercise.id]);

  useEffect(() => {
    const correctOption = exercise.options.find((o) => o.id === exercise.correctOptionId);
    onStateChange(selectedId !== null, () => ({
      correct: selectedId === exercise.correctOptionId,
      correctAnswerLabel: correctOption?.label,
    }));
  }, [selectedId, exercise, onStateChange]);

  return (
    <div className="flex flex-col gap-3" role="radiogroup" aria-label={exercise.prompt}>
      {exercise.options.map((option, idx) => {
        const isSelected = selectedId === option.id;
        const isCorrectOption = option.id === exercise.correctOptionId;

        let stateClass =
          'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80';
        if (submitted) {
          if (isCorrectOption) {
            stateClass =
              'bg-lime-100 dark:bg-lime-950/60 border-duo-green text-lime-900 dark:text-lime-200';
          } else if (isSelected) {
            stateClass =
              'bg-rose-100 dark:bg-rose-950/60 border-duo-red text-rose-900 dark:text-rose-200';
          }
        } else if (isSelected) {
          stateClass =
            'bg-sky-50 dark:bg-sky-950/60 border-duo-blue text-sky-900 dark:text-sky-100';
        }

        return (
          <button
            key={option.id}
            type="button"
            disabled={submitted}
            role="radio"
            aria-checked={isSelected}
            onClick={() => setSelectedId(option.id)}
            className={`w-full text-left flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border-2 border-b-4 transition-all cursor-pointer active:translate-y-[1px] disabled:cursor-default ${stateClass}`}
          >
            <div>
              <div className="font-extrabold text-base">{option.label}</div>
              {option.sublabel && (
                <div className="text-sm font-semibold opacity-75 mt-0.5">
                  {option.sublabel}
                </div>
              )}
            </div>
            <span className="w-7 h-7 rounded-lg border-2 border-slate-300 dark:border-slate-600 grid place-items-center text-xs font-extrabold text-slate-400 shrink-0">
              {idx + 1}
            </span>
          </button>
        );
      })}
    </div>
  );
}
