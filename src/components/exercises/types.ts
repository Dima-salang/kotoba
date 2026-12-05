import type { Exercise } from '../../domain/exercise';

export interface ExerciseOutcome {
  correct: boolean;
  correctAnswerLabel?: string;
}

export interface ExerciseComponentProps<T extends Exercise = Exercise> {
  exercise: T;
  submitted: boolean;
  isCorrect: boolean | null;
  onStateChange: (canSubmit: boolean, evaluate: () => ExerciseOutcome) => void;
  onAutoSubmit?: (outcome: ExerciseOutcome) => void;
}
