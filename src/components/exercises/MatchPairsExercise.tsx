import { useEffect, useMemo, useState } from 'react';
import type { MatchPairsSchema } from '../../domain/exercise';
import type { z } from 'zod';
import { seededShuffle } from '../../lib/shuffle';
import { AnnotatedToken } from '../ui/AnnotatedToken';
import type { ExerciseComponentProps } from './types';

type MatchPairsExercise = z.infer<typeof MatchPairsSchema>;

export function MatchPairsExercise({
  exercise,
  submitted,
  onStateChange,
  onAutoSubmit,
}: ExerciseComponentProps<MatchPairsExercise>) {
  const leftItems = useMemo(
    () => seededShuffle(exercise.pairs, `${exercise.id}-left`),
    [exercise.pairs, exercise.id]
  );
  const rightItems = useMemo(
    () => seededShuffle(exercise.pairs, `${exercise.id}-right`),
    [exercise.pairs, exercise.id]
  );

  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [selectedRightId, setSelectedRightId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [errorPair, setErrorPair] = useState<{ leftId: string; rightId: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);

  useEffect(() => {
    setSelectedLeftId(null);
    setSelectedRightId(null);
    setMatchedIds([]);
    setErrorPair(null);
    setMistakes(0);
  }, [exercise.id]);

  const allMatched = matchedIds.length === exercise.pairs.length;

  useEffect(() => {
    onStateChange(allMatched, () => ({
      correct: mistakes === 0,
      correctAnswerLabel:
        mistakes > 0 ? `Completed with ${mistakes} mismatch${mistakes > 1 ? 'es' : ''}` : undefined,
    }));
  }, [allMatched, mistakes, onStateChange]);

  const tryMatch = (leftId: string, rightId: string) => {
    if (leftId === rightId) {
      const nextMatched = [...matchedIds, leftId];
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setSelectedRightId(null);
      if (nextMatched.length === exercise.pairs.length && onAutoSubmit) {
        onAutoSubmit({
          correct: mistakes === 0,
          correctAnswerLabel:
            mistakes > 0
              ? `Completed with ${mistakes} mismatch${mistakes > 1 ? 'es' : ''}`
              : undefined,
        });
      }
    } else {
      setMistakes((m) => m + 1);
      setErrorPair({ leftId, rightId });
      setTimeout(() => {
        setErrorPair(null);
        setSelectedLeftId(null);
        setSelectedRightId(null);
      }, 420);
    }
  };

  const handleLeftClick = (id: string) => {
    if (submitted || matchedIds.includes(id) || errorPair) return;
    if (selectedRightId) {
      tryMatch(id, selectedRightId);
    } else {
      setSelectedLeftId((prev) => (prev === id ? null : id));
    }
  };

  const handleRightClick = (id: string) => {
    if (submitted || matchedIds.includes(id) || errorPair) return;
    if (selectedLeftId) {
      tryMatch(selectedLeftId, id);
    } else {
      setSelectedRightId((prev) => (prev === id ? null : id));
    }
  };

  const tileStyle = (isMatched: boolean, isError: boolean, isSelected: boolean) => {
    if (isMatched) {
      return 'border-duo-green bg-lime-100 dark:bg-lime-950/50 text-lime-800 dark:text-lime-300 opacity-55 cursor-default';
    }
    if (isError) {
      return 'border-duo-red bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200';
    }
    if (isSelected) {
      return 'border-duo-blue bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-100';
    }
    return 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 active:translate-y-[1px] cursor-pointer';
  };

  return (
    <div className="grid grid-cols-2 gap-3.5">
      <div className="flex flex-col gap-2.5" aria-label="Left terms">
        {leftItems.map((pair) => {
          const isMatched = matchedIds.includes(pair.id);
          const isSelected = selectedLeftId === pair.id;
          const isError = errorPair?.leftId === pair.id;

          return (
            <button
              key={pair.id}
              type="button"
              disabled={submitted || isMatched}
              onClick={() => handleLeftClick(pair.id)}
              className={`px-4 py-3.5 rounded-2xl border-2 border-b-4 font-extrabold text-center transition-all ${tileStyle(
                isMatched,
                isError,
                isSelected
              )}`}
            >
              <AnnotatedToken token={pair.left} />
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2.5" aria-label="Right definitions">
        {rightItems.map((pair) => {
          const isMatched = matchedIds.includes(pair.id);
          const isSelected = selectedRightId === pair.id;
          const isError = errorPair?.rightId === pair.id;

          return (
            <button
              key={pair.id}
              type="button"
              disabled={submitted || isMatched}
              onClick={() => handleRightClick(pair.id)}
              className={`px-4 py-3.5 rounded-2xl border-2 border-b-4 font-extrabold text-center transition-all ${tileStyle(
                isMatched,
                isError,
                isSelected
              )}`}
            >
              <AnnotatedToken token={pair.right} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
