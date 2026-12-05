import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, BookOpen, CheckCircle2, X, XCircle } from 'lucide-react';
import type { Exercise } from '../../domain/exercise';
import {
  loadLessonExercises,
  recordLessonCompletion,
  type LessonRecord,
} from '../../services/kotoba-repository';
import { ExerciseRenderer } from '../exercises/ExerciseRenderer';
import type { ExerciseOutcome } from '../exercises/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ProgressBar } from '../ui/ProgressBar';
import { LessonLectureView } from './LessonLectureView';

interface LessonRunnerProps {
  lesson: LessonRecord;
  onExit: () => void;
  onCompleted: () => void;
}

export function LessonRunner({ lesson, onExit, onCompleted }: LessonRunnerProps) {
  const [queue, setQueue] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [canSubmit, setCanSubmit] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [outcome, setOutcome] = useState<ExerciseOutcome | null>(null);
  const [earnedXp, setEarnedXp] = useState(0);
  const [firstPassCorrect, setFirstPassCorrect] = useState(0);
  const [initialCount, setInitialCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showLecture, setShowLecture] = useState(Boolean(lesson.lecture));
  const [hasStartedExercises, setHasStartedExercises] = useState(false);

  const evaluatorRef = useRef<() => ExerciseOutcome>(() => ({ correct: false }));
  const retriedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadLessonExercises(lesson.id).then((items) => {
      if (!active) return;
      setQueue(items);
      setInitialCount(items.length);
      setIndex(0);
      setEarnedXp(0);
      setFirstPassCorrect(0);
      setFinished(false);
      setSubmitted(false);
      setOutcome(null);
      retriedIdsRef.current.clear();
      setShowLecture(Boolean(lesson.lecture));
      setHasStartedExercises(false);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [lesson.id, lesson.lecture]);

  const currentExercise = queue[index];

  const handleStateChange = useCallback(
    (ready: boolean, evaluate: () => ExerciseOutcome) => {
      setCanSubmit(ready);
      evaluatorRef.current = evaluate;
    },
    []
  );

  const applyOutcome = useCallback(
    (result: ExerciseOutcome) => {
      if (!currentExercise || submitted) return;
      setSubmitted(true);
      setOutcome(result);

      if (result.correct) {
        setEarnedXp((xp) => xp + currentExercise.xp);
        if (!retriedIdsRef.current.has(currentExercise.id)) {
          setFirstPassCorrect((c) => c + 1);
        }
      } else if (!retriedIdsRef.current.has(currentExercise.id)) {
        retriedIdsRef.current.add(currentExercise.id);
        setQueue((prev) => [...prev, currentExercise]);
      }
    },
    [currentExercise, submitted]
  );

  const handleCheck = useCallback(() => {
    if (!canSubmit || submitted) return;
    applyOutcome(evaluatorRef.current());
  }, [canSubmit, submitted, applyOutcome]);

  const handleContinue = useCallback(async () => {
    if (!submitted) return;
    const nextIdx = index + 1;
    if (nextIdx >= queue.length) {
      setSaving(true);
      await recordLessonCompletion(lesson.id, Math.max(10, earnedXp));
      setSaving(false);
      setFinished(true);
      return;
    }
    setIndex(nextIdx);
    setSubmitted(false);
    setOutcome(null);
    setCanSubmit(false);
  }, [submitted, index, queue.length, lesson.id, earnedXp]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || finished || loading || showLecture) return;
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'TEXTAREA') return;

      if (submitted) {
        e.preventDefault();
        void handleContinue();
      } else if (canSubmit) {
        e.preventDefault();
        handleCheck();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, loading, showLecture, submitted, canSubmit, handleCheck, handleContinue]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <Card>Loading lesson exercises...</Card>
      </div>
    );
  }

  if (showLecture && lesson.lecture) {
    return (
      <LessonLectureView
        lecture={lesson.lecture}
        exerciseCount={queue.length}
        isMidLesson={hasStartedExercises}
        onStartExercises={() => {
          setShowLecture(false);
          setHasStartedExercises(true);
        }}
        onExit={onExit}
      />
    );
  }

  if (queue.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <Card className="max-w-md w-full text-center">
          <h2 className="text-xl font-black mb-2">No exercises found</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            This lesson does not have any valid exercises yet.
          </p>
          <Button onClick={onExit}>BACK TO LEARN</Button>
        </Card>
      </div>
    );
  }

  if (finished) {
    const accuracy =
      initialCount > 0 ? Math.round((firstPassCorrect / initialCount) * 100) : 100;

    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <Card className="max-w-md w-full text-center py-10 px-7">
          <div className="w-20 h-20 rounded-full bg-amber-100 dark:bg-amber-900/40 text-duo-gold inline-grid place-items-center mb-4">
            <Award size={42} />
          </div>
          <h1 className="text-3xl font-black text-duo-gold mb-1">Lesson Complete!</h1>
          <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mb-6">
            {lesson.title}
          </p>

          <div className="flex justify-center gap-2.5 flex-wrap mb-8">
            <Badge variant="accent">+{Math.max(10, earnedXp)} XP</Badge>
            <Badge variant="success">{accuracy}% Accuracy</Badge>
            <Badge variant="neutral">{initialCount} Exercises</Badge>
          </div>

          <Button size="lg" variant="success" className="w-full" onClick={onCompleted}>
            CONTINUE
          </Button>
        </Card>
      </div>
    );
  }

  const footerClasses = submitted
    ? outcome?.correct
      ? 'bg-lime-100 dark:bg-lime-950/90 border-lime-300 dark:border-lime-800'
      : 'bg-rose-100 dark:bg-rose-950/90 border-rose-300 dark:border-rose-800'
    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="w-full max-w-3xl mx-auto px-5 pt-6 pb-3 flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={onExit} aria-label="Exit lesson">
          <X size={22} />
        </Button>
        <div className="flex-1">
          <ProgressBar
            value={index + (submitted ? 1 : 0)}
            max={queue.length}
            label="Lesson progress"
          />
        </div>
        {lesson.lecture && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowLecture(true)}
            aria-label="Open lesson lecture"
          >
            <BookOpen size={18} />
            Guide
          </Button>
        )}
        <Badge variant="accent">+{currentExercise.xp} XP</Badge>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-5 pt-6 pb-40 flex flex-col justify-center">
        <div className="mb-3">
          <Badge variant="neutral">
            {index + 1} of {queue.length}
          </Badge>
        </div>

        <h2 className="text-2xl md:text-3xl font-black leading-snug mb-5">
          {currentExercise.prompt}
        </h2>

        {currentExercise.contextSnippet && (
          <pre className="bg-slate-900 text-slate-100 font-mono text-sm p-4 rounded-2xl mb-5 whitespace-pre-wrap overflow-x-auto border-2 border-slate-800">
            {currentExercise.contextSnippet}
          </pre>
        )}

        <ExerciseRenderer
          exercise={currentExercise}
          submitted={submitted}
          isCorrect={outcome?.correct ?? null}
          onStateChange={handleStateChange}
          onAutoSubmit={applyOutcome}
        />
      </main>

      <footer
        className={`fixed bottom-0 inset-x-0 z-20 border-t-2 px-5 py-4 transition-colors ${footerClasses}`}
      >
        <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          {!submitted ? (
            <>
              <span className="text-sm font-bold text-slate-400 hidden sm:inline">
                {lesson.title}
              </span>
              <Button
                size="lg"
                variant="success"
                disabled={!canSubmit}
                onClick={handleCheck}
                className="sm:ml-auto"
              >
                CHECK
              </Button>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3">
                {outcome?.correct ? (
                  <CheckCircle2
                    size={28}
                    className="text-duo-green shrink-0 mt-0.5"
                  />
                ) : (
                  <XCircle size={28} className="text-duo-red shrink-0 mt-0.5" />
                )}
                <div>
                  <div
                    className={`font-black text-lg ${
                      outcome?.correct
                        ? 'text-lime-800 dark:text-lime-300'
                        : 'text-rose-800 dark:text-rose-300'
                    }`}
                  >
                    {outcome?.correct ? 'Nicely done!' : 'Not quite'}
                  </div>
                  {!outcome?.correct && outcome?.correctAnswerLabel && (
                    <div className="text-sm font-extrabold text-rose-700 dark:text-rose-300 mt-0.5">
                      Correct answer: {outcome.correctAnswerLabel}
                    </div>
                  )}
                  <div className="text-sm font-semibold text-slate-700 dark:text-slate-200 mt-1">
                    {currentExercise.explanation}
                  </div>
                </div>
              </div>

              <Button
                size="lg"
                variant={outcome?.correct ? 'success' : 'danger'}
                disabled={saving}
                onClick={handleContinue}
                className="shrink-0"
              >
                {saving ? 'SAVING...' : 'CONTINUE'}
              </Button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
