import { useEffect, useState } from 'react';
import type { ShortAnswerSchema } from '../../domain/exercise';
import type { z } from 'zod';
import type { ExerciseComponentProps } from './types';

type ShortAnswerExercise = z.infer<typeof ShortAnswerSchema>;

export function ShortAnswerExercise({
  exercise,
  submitted,
  onStateChange,
}: ExerciseComponentProps<ShortAnswerExercise>) {
  const [value, setValue] = useState('');

  useEffect(() => {
    setValue('');
  }, [exercise.id]);

  useEffect(() => {
    onStateChange(value.trim().length > 0, () => {
      const normalizedInput = exercise.caseSensitive
        ? value.trim()
        : value.trim().toLowerCase();

      const correct = exercise.acceptedAnswers.some((ans) => {
        const candidate = exercise.caseSensitive ? ans.trim() : ans.trim().toLowerCase();
        return candidate === normalizedInput;
      });

      return {
        correct,
        correctAnswerLabel: exercise.acceptedAnswers[0],
      };
    });
  }, [value, exercise, onStateChange]);

  return (
    <input
      type="text"
      disabled={submitted}
      autoFocus
      value={value}
      placeholder={exercise.placeholder ?? 'Type your answer...'}
      aria-label={exercise.prompt}
      onChange={(e) => setValue(e.target.value)}
      className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-lg font-bold focus:outline-none focus:border-duo-blue disabled:opacity-70"
    />
  );
}
