import { useEffect, useMemo, useState } from 'react';
import type { ClozeFillSchema, Token } from '../../domain/exercise';
import type { z } from 'zod';
import { seededShuffle } from '../../lib/shuffle';
import { AnnotatedToken } from '../ui/AnnotatedToken';
import type { ExerciseComponentProps } from './types';

type ClozeFillExercise = z.infer<typeof ClozeFillSchema>;

interface BankChoice {
  key: string;
  token: Token;
}

function toBankToken(choice: string | Token): Token {
  return typeof choice === 'string' ? { text: choice } : choice;
}

export function ClozeFillExercise({
  exercise,
  submitted,
  onStateChange,
}: ExerciseComponentProps<ClozeFillExercise>) {
  const blanks = useMemo(
    () => exercise.segments.filter((s) => s.kind === 'blank'),
    [exercise.segments]
  );

  const bankChoices = useMemo<BankChoice[] | undefined>(
    () =>
      exercise.wordBankChoices
        ? seededShuffle(
            exercise.wordBankChoices.map((choice, idx) => ({
              key: `${exercise.id}-choice-${idx}`,
              token: toBankToken(choice),
            })),
            exercise.id
          )
        : undefined,
    [exercise.wordBankChoices, exercise.id]
  );

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selectedBankKeys, setSelectedBankKeys] = useState<Record<string, string>>({});
  const [activeBlankId, setActiveBlankId] = useState<string | null>(
    blanks[0]?.blankId ?? null
  );

  useEffect(() => {
    setAnswers({});
    setSelectedBankKeys({});
    setActiveBlankId(blanks[0]?.blankId ?? null);
  }, [exercise.id, blanks]);

  useEffect(() => {
    const allFilled = blanks.every((b) => (answers[b.blankId] ?? '').trim().length > 0);
    const expectedSummary = blanks.map((b) => b.acceptedValues[0]).join(', ');

    onStateChange(allFilled, () => {
      const correct = blanks.every((b) => {
        const userVal = (answers[b.blankId] ?? '').trim().toLowerCase();
        return b.acceptedValues.some((accepted) => accepted.trim().toLowerCase() === userVal);
      });
      return {
        correct,
        correctAnswerLabel: expectedSummary,
      };
    });
  }, [answers, blanks, onStateChange]);

  const usedBankKeys = useMemo(
    () => new Set(Object.values(selectedBankKeys)),
    [selectedBankKeys]
  );

  const bankChoiceByKey = useMemo(
    () => new Map((bankChoices ?? []).map((c) => [c.key, c.token])),
    [bankChoices]
  );

  const handleBankPick = (choice: BankChoice) => {
    if (submitted || usedBankKeys.has(choice.key)) return;
    const targetId =
      activeBlankId ??
      blanks.find((b) => !(answers[b.blankId] ?? '').trim())?.blankId ??
      blanks[0]?.blankId;
    if (!targetId) return;

    const nextAnswers = { ...answers, [targetId]: choice.token.text };
    setAnswers(nextAnswers);
    setSelectedBankKeys((prev) => ({ ...prev, [targetId]: choice.key }));

    const nextEmpty = blanks.find((b) => !(nextAnswers[b.blankId] ?? '').trim());
    setActiveBlankId(nextEmpty?.blankId ?? null);
  };

  const clearBlank = (blankId: string) => {
    if (submitted) return;
    setAnswers((prev) => {
      const copy = { ...prev };
      delete copy[blankId];
      return copy;
    });
    setSelectedBankKeys((prev) => {
      const copy = { ...prev };
      delete copy[blankId];
      return copy;
    });
    setActiveBlankId(blankId);
  };

  return (
    <div>
      <div className="p-5 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-lg font-bold leading-loose flex flex-wrap items-baseline gap-2 mb-5">
        {exercise.segments.map((seg, idx) => {
          if (seg.kind === 'text') {
            return (
              <AnnotatedToken
                key={`txt-${idx}`}
                token={{ text: seg.value, annotation: seg.annotation }}
              />
            );
          }

          const value = answers[seg.blankId] ?? '';
          if (bankChoices) {
            const isActive = activeBlankId === seg.blankId && !submitted;
            const selectedKey = selectedBankKeys[seg.blankId];
            const selectedToken = selectedKey ? bankChoiceByKey.get(selectedKey) : undefined;
            return (
              <button
                key={seg.blankId}
                type="button"
                disabled={submitted}
                onClick={() => (value ? clearBlank(seg.blankId) : setActiveBlankId(seg.blankId))}
                className={`min-w-[88px] px-3 py-1 rounded-xl border-2 font-extrabold text-center transition-all cursor-pointer ${
                  value
                    ? 'border-solid border-duo-blue bg-sky-50 dark:bg-sky-950/60 text-duo-blue'
                    : 'border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 text-slate-400'
                } ${isActive ? 'ring-2 ring-duo-blue ring-offset-1' : ''}`}
              >
                {selectedToken ? (
                  <AnnotatedToken token={selectedToken} />
                ) : (
                  value || '_____'
                )}
              </button>
            );
          }

          return (
            <input
              key={seg.blankId}
              type="text"
              disabled={submitted}
              value={value}
              placeholder="type..."
              aria-label={`Blank ${idx + 1}`}
              onChange={(e) =>
                setAnswers((prev) => ({ ...prev, [seg.blankId]: e.target.value }))
              }
              className="min-w-[130px] px-3 py-1 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 font-bold focus:outline-none focus:border-duo-blue"
            />
          );
        })}
      </div>

      {bankChoices && (
        <div className="flex flex-wrap gap-2.5 justify-center" aria-label="Word bank choices">
          {bankChoices.map((choice) => {
            const isUsed = usedBankKeys.has(choice.key);
            return (
              <button
                key={choice.key}
                type="button"
                disabled={submitted || isUsed}
                onClick={() => handleBankPick(choice)}
                className={`px-3.5 py-2 rounded-2xl border-2 border-b-4 font-extrabold transition-all ${
                  isUsed
                    ? 'bg-slate-200 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-transparent select-none pointer-events-none'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 active:translate-y-[1px] cursor-pointer'
                }`}
              >
                <AnnotatedToken token={choice.token} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
