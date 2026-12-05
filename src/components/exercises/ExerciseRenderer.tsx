import { ClozeFillExercise } from './ClozeFillExercise';
import { MatchPairsExercise } from './MatchPairsExercise';
import { MultipleChoiceExercise } from './MultipleChoiceExercise';
import { SequenceBuilderExercise } from './SequenceBuilderExercise';
import { ShortAnswerExercise } from './ShortAnswerExercise';
import { SpotTheBugExercise } from './SpotTheBugExercise';
import type { ExerciseComponentProps } from './types';

export function ExerciseRenderer({
  exercise,
  submitted,
  isCorrect,
  onStateChange,
  onAutoSubmit,
}: ExerciseComponentProps) {
  switch (exercise.type) {
    case 'multiple_choice':
      return (
        <MultipleChoiceExercise
          exercise={exercise}
          submitted={submitted}
          isCorrect={isCorrect}
          onStateChange={onStateChange}
        />
      );
    case 'sequence_builder':
      return (
        <SequenceBuilderExercise
          exercise={exercise}
          submitted={submitted}
          isCorrect={isCorrect}
          onStateChange={onStateChange}
        />
      );
    case 'cloze_fill':
      return (
        <ClozeFillExercise
          exercise={exercise}
          submitted={submitted}
          isCorrect={isCorrect}
          onStateChange={onStateChange}
        />
      );
    case 'match_pairs':
      return (
        <MatchPairsExercise
          exercise={exercise}
          submitted={submitted}
          isCorrect={isCorrect}
          onStateChange={onStateChange}
          onAutoSubmit={onAutoSubmit}
        />
      );
    case 'spot_the_bug':
      return (
        <SpotTheBugExercise
          exercise={exercise}
          submitted={submitted}
          isCorrect={isCorrect}
          onStateChange={onStateChange}
        />
      );
    case 'short_answer':
      return (
        <ShortAnswerExercise
          exercise={exercise}
          submitted={submitted}
          isCorrect={isCorrect}
          onStateChange={onStateChange}
        />
      );
  }
}
