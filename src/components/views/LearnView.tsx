import { useMemo, useState } from 'react';
import { BookOpen, Check, Lock, Play, RotateCcw, Star, Unlock, Upload } from 'lucide-react';
import type {
  LessonRecord,
  SubjectRecord,
  UnitWithLessons,
} from '../../repository';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

interface LearnViewProps {
  subjects: SubjectRecord[];
  units: UnitWithLessons[];
  onStartLesson: (lesson: LessonRecord) => void;
  onUnlockLesson: (lessonId: string) => Promise<void>;
  onGoToImport: () => void;
}

const UNIT_BANNERS = [
  'bg-duo-green border-duo-green-lip',
  'bg-duo-blue border-duo-blue-lip',
  'bg-duo-purple border-duo-purple-lip',
  'bg-duo-orange border-duo-orange-lip',
];

// Gentle S-curve horizontal offsets (in px) for Duolingo-style winding path
const PATH_OFFSETS = [0, 44, 68, 44, 0, -44, -68, -44];

export function LearnView({
  subjects,
  units,
  onStartLesson,
  onUnlockLesson,
  onGoToImport,
}: LearnViewProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [unlockingLessonId, setUnlockingLessonId] = useState<string | null>(null);

  const filteredUnits = useMemo(() => {
    if (selectedSubjectId === 'all') return units;
    return units.filter((u) => u.subjectId === selectedSubjectId);
  }, [units, selectedSubjectId]);

  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.title])),
    [subjects]
  );

  if (units.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen size={34} />}
        title="No courses yet"
        description="Import an LLM-generated course bundle to start your learning path."
        action={
          <Button variant="success" onClick={onGoToImport}>
            <Upload size={16} />
            IMPORT COURSE
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      {subjects.length > 1 && (
        <div className="flex gap-2 flex-wrap" role="tablist" aria-label="Filter by subject">
          <button
            type="button"
            role="tab"
            aria-selected={selectedSubjectId === 'all'}
            onClick={() => setSelectedSubjectId('all')}
            className={`px-4 py-2 rounded-2xl font-extrabold text-sm border-2 border-b-4 transition-all cursor-pointer ${
              selectedSubjectId === 'all'
                ? 'bg-duo-blue text-white border-duo-blue-lip'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            All Subjects
          </button>
          {subjects.map((subject) => (
            <button
              key={subject.id}
              type="button"
              role="tab"
              aria-selected={selectedSubjectId === subject.id}
              onClick={() => setSelectedSubjectId(subject.id)}
              className={`px-4 py-2 rounded-2xl font-extrabold text-sm border-2 border-b-4 transition-all cursor-pointer ${
                selectedSubjectId === subject.id
                  ? 'bg-duo-blue text-white border-duo-blue-lip'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
              }`}
            >
              {subject.title}
            </button>
          ))}
        </div>
      )}

      {filteredUnits.map((unit, unitIdx) => {
        const bannerTheme = UNIT_BANNERS[unitIdx % UNIT_BANNERS.length];
        const completedLessons = unit.lessons.filter((l) => l.completedCount > 0).length;
        const firstActiveId = unit.lessons.find(
          (l) => !l.isLocked && l.completedCount === 0
        )?.id;

        return (
          <section key={unit.id} className="space-y-8">
            {/* Duolingo Unit Banner */}
            <div
              className={`rounded-2xl border-b-4 px-6 py-5 text-white shadow-xs flex items-center justify-between gap-4 ${bannerTheme}`}
            >
              <div>
                <div className="text-xs font-black uppercase tracking-widest opacity-85 mb-1">
                  {subjectById.get(unit.subjectId) ?? unit.subjectId} · Unit {unitIdx + 1}
                </div>
                <h2 className="text-xl md:text-2xl font-black leading-tight">
                  {unit.title}
                </h2>
                {unit.description && (
                  <p className="text-sm font-semibold opacity-90 mt-1">
                    {unit.description}
                  </p>
                )}
              </div>

              <div className="shrink-0 px-3.5 py-2 rounded-xl bg-black/15 font-extrabold text-sm">
                {completedLessons}/{unit.lessons.length}
              </div>
            </div>

            {/* Winding Lesson Path */}
            <div className="flex flex-col items-center gap-7 py-3">
              {unit.lessons.map((lesson, idx) => {
                const isCompleted = lesson.completedCount > 0;
                const isLocked = lesson.isLocked;
                const isCurrent = lesson.id === firstActiveId;
                const offsetPx = PATH_OFFSETS[idx % PATH_OFFSETS.length];

                const circleClass = isLocked
                  ? 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                  : isCompleted
                    ? 'bg-duo-gold border-duo-gold-lip text-amber-950 hover:brightness-105 active:translate-y-[3px] active:border-b-[3px] cursor-pointer'
                    : 'bg-duo-green border-duo-green-lip text-white hover:bg-duo-green-hover active:translate-y-[3px] active:border-b-[3px] cursor-pointer';

                return (
                  <div
                    key={lesson.id}
                    className="relative flex flex-col items-center"
                    style={{ transform: `translateX(${offsetPx}px)` }}
                  >
                    {isCurrent && (
                      <div className="mb-2 px-3 py-1 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 text-duo-green font-black text-xs uppercase tracking-wider shadow-sm animate-bounce">
                        START
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => onStartLesson(lesson)}
                      aria-label={`${lesson.title}${isLocked ? ' (Locked)' : ''}`}
                      className={`w-18 h-18 rounded-full border-b-[6px] grid place-items-center transition-all shadow-sm ${circleClass}`}
                    >
                      {isCompleted ? (
                        <Check size={30} strokeWidth={3} />
                      ) : isLocked ? (
                        <Lock size={24} strokeWidth={2.5} />
                      ) : lesson.type === 'review' ? (
                        <RotateCcw size={26} strokeWidth={2.75} />
                      ) : isCurrent ? (
                        <Star size={28} strokeWidth={2.5} className="fill-white" />
                      ) : (
                        <Play size={26} strokeWidth={2.75} className="fill-current ml-0.5" />
                      )}
                    </button>

                    <div className="mt-2 text-center max-w-[180px]">
                      <div
                        className={`text-sm font-extrabold leading-snug ${
                          isLocked
                            ? 'text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {lesson.title}
                      </div>
                      {isCompleted && (
                        <div className="text-xs font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                          Completed {lesson.completedCount}×
                        </div>
                      )}
                      {isLocked && (
                        <button
                          type="button"
                          disabled={unlockingLessonId === lesson.id}
                          onClick={async () => {
                            setUnlockingLessonId(lesson.id);
                            try {
                              await onUnlockLesson(lesson.id);
                            } finally {
                              setUnlockingLessonId(null);
                            }
                          }}
                          className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-extrabold text-slate-600 dark:text-slate-300 hover:border-duo-blue hover:text-duo-blue transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Unlock size={12} strokeWidth={2.5} />
                          <span>
                            {unlockingLessonId === lesson.id ? 'Unlocking...' : 'Unlock'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
