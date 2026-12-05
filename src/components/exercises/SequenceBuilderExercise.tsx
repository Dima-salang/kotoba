import { useEffect, useMemo, useState } from 'react';
import type { SequenceBuilderSchema, Token } from '../../domain/exercise';
import type { z } from 'zod';
import { seededShuffle } from '../../lib/shuffle';
import { AnnotatedToken } from '../ui/AnnotatedToken';
import type { ExerciseComponentProps } from './types';

type SequenceBuilderExercise = z.infer<typeof SequenceBuilderSchema>;

interface BankToken {
  key: string;
  token: Token;
}

export function SequenceBuilderExercise({
  exercise,
  submitted,
  onStateChange,
}: ExerciseComponentProps<SequenceBuilderExercise>) {
  const bankTokens = useMemo<BankToken[]>(() => {
    const all = [...exercise.targetTokens, ...exercise.distractorTokens].map((token, idx) => ({
      key: `${exercise.id}-tok-${idx}`,
      token,
    }));
    return seededShuffle(all, exercise.id);
  }, [exercise]);

  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  useEffect(() => {
    setSelectedKeys([]);
  }, [exercise.id]);

  const tokenByKey = useMemo(
    () => new Map(bankTokens.map((item) => [item.key, item.token])),
    [bankTokens]
  );

  useEffect(() => {
    const built = selectedKeys
      .map((key) => tokenByKey.get(key)?.text ?? '')
      .join(exercise.joinDelimiter)
      .trim();

    onStateChange(selectedKeys.length > 0, () => {
      const normalizedAccepted = exercise.acceptedSequences.map((s) => s.trim());
      return {
        correct: normalizedAccepted.includes(built),
        correctAnswerLabel: exercise.acceptedSequences[0],
      };
    });
  }, [selectedKeys, tokenByKey, exercise, onStateChange]);

  const addToken = (key: string) => {
    if (submitted || selectedKeys.includes(key)) return;
    setSelectedKeys((prev) => [...prev, key]);
  };

  const removeToken = (key: string) => {
    if (submitted) return;
    setSelectedKeys((prev) => prev.filter((k) => k !== key));
  };

  const isMultiline = exercise.joinDelimiter === '\n';

  return (
    <div>
      <div
        className={`min-h-[76px] p-3.5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-wrap gap-2 items-center mb-5 ${
          isMultiline ? 'flex-col items-stretch' : ''
        }`}
        aria-label="Your answer sequence"
      >
        {selectedKeys.length === 0 ? (
          <span className="text-sm font-bold text-slate-400">
            Tap tiles below to build your answer...
          </span>
        ) : (
          selectedKeys.map((key) => {
            const token = tokenByKey.get(key);
            if (!token) return null;
            return (
              <button
                key={key}
                type="button"
                disabled={submitted}
                onClick={() => removeToken(key)}
                className="px-3.5 py-2 rounded-2xl border-2 border-b-4 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-extrabold hover:bg-slate-50 dark:hover:bg-slate-700 active:translate-y-[1px] cursor-pointer"
              >
                <AnnotatedToken token={token} />
              </button>
            );
          })
        )}
      </div>

      <div className="flex flex-wrap gap-2.5 justify-center" aria-label="Available tokens">
        {bankTokens.map(({ key, token }) => {
          const isUsed = selectedKeys.includes(key);
          return (
            <button
              key={key}
              type="button"
              disabled={submitted || isUsed}
              onClick={() => addToken(key)}
              className={`px-3.5 py-2 rounded-2xl border-2 border-b-4 font-extrabold transition-all ${
                isUsed
                  ? 'bg-slate-200 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-transparent select-none pointer-events-none'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 active:translate-y-[1px] cursor-pointer'
              }`}
            >
              <AnnotatedToken token={token} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
