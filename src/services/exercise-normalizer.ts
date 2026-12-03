import {
  ExerciseSchema,
  type ClozeFillSchema,
  type Exercise,
  type MatchPairsSchema,
  type MultipleChoiceSchema,
  type SequenceBuilderSchema,
  type ShortAnswerSchema,
  type SpotTheBugSchema,
} from '../domain/exercise';
import type { LlmExercise } from '../domain/import-schema';
import { err, ok, type Result } from '../lib/result';
import type { z } from 'zod';

type BaseFields = Pick<
  Exercise,
  'id' | 'conceptIds' | 'xp' | 'prompt' | 'contextSnippet' | 'explanation'
>;

function normalizeMultipleChoice(
  raw: Extract<LlmExercise, { type: 'multiple_choice' }>,
  base: BaseFields
): Result<z.infer<typeof MultipleChoiceSchema>> {
  const options = raw.options.map((opt, idx) => ({
    id: `${base.id}-opt-${idx}`,
    label: opt.label,
    sublabel: opt.sublabel,
  }));

  const correctOption = options[raw.correctIndex];
  if (!correctOption) {
    return err(`Exercise "${base.id}": correctIndex ${raw.correctIndex} is out of bounds.`);
  }

  return ok({
    ...base,
    type: 'multiple_choice',
    options,
    correctOptionId: correctOption.id,
  });
}

function normalizeSequenceBuilder(
  raw: Extract<LlmExercise, { type: 'sequence_builder' }>,
  base: BaseFields
): Result<z.infer<typeof SequenceBuilderSchema>> {
  const canonical = raw.targetTokens.map((t) => t.text).join(raw.joinDelimiter);
  const acceptedSequences = Array.from(new Set([canonical, ...raw.extraAcceptedSequences]));

  return ok({
    ...base,
    type: 'sequence_builder',
    joinDelimiter: raw.joinDelimiter,
    targetTokens: raw.targetTokens,
    distractorTokens: raw.distractorTokens,
    acceptedSequences,
  });
}

function normalizeClozeFill(
  raw: Extract<LlmExercise, { type: 'cloze_fill' }>,
  base: BaseFields
): Result<z.infer<typeof ClozeFillSchema>> {
  const parts = raw.template.split(/(\{\{[^}]+\}\})/g).filter(Boolean);
  const primaryAnswers: string[] = [];

  const segments = parts.map((part, idx) => {
    const isBlank = part.startsWith('{{') && part.endsWith('}}');
    if (!isBlank) {
      return { kind: 'text' as const, value: part };
    }

    const acceptedValues = part
      .slice(2, -2)
      .split('|')
      .map((val) => val.trim())
      .filter(Boolean);

    if (acceptedValues.length > 0) {
      primaryAnswers.push(acceptedValues[0]);
    }

    return {
      kind: 'blank' as const,
      blankId: `${base.id}-blank-${idx}`,
      acceptedValues,
    };
  });

  if (primaryAnswers.length === 0) {
    return err(`Exercise "${base.id}": cloze_fill template must contain at least one {{blank}}.`);
  }

  const wordBankChoices =
    raw.distractorChoices.length > 0
      ? [...primaryAnswers, ...raw.distractorChoices]
      : undefined;

  return ok({
    ...base,
    type: 'cloze_fill',
    segments,
    wordBankChoices,
  });
}

function normalizeMatchPairs(
  raw: Extract<LlmExercise, { type: 'match_pairs' }>,
  base: BaseFields
): Result<z.infer<typeof MatchPairsSchema>> {
  return ok({
    ...base,
    type: 'match_pairs',
    pairs: raw.pairs.map((pair, idx) => ({
      id: `${base.id}-pair-${idx}`,
      left: pair.left,
      right: pair.right,
    })),
  });
}

function normalizeSpotTheBug(
  raw: Extract<LlmExercise, { type: 'spot_the_bug' }>,
  base: BaseFields
): Result<z.infer<typeof SpotTheBugSchema>> {
  const match = raw.markedText.match(/\[\[(.+?)\s*=>\s*(.+?)\]\]/);
  if (!match) {
    return err(`Exercise "${base.id}": spot_the_bug requires [[bug => fix]] syntax.`);
  }

  const [fullTag, bugText, fixText] = match;
  const [before, after] = raw.markedText.split(fullTag);

  const splitTokens = (text: string) =>
    raw.layout === 'multiline'
      ? text.split('\n').filter((line) => line.length > 0)
      : text.split(/(\s+)/).filter((token) => token.trim().length > 0);

  const segments = [
    ...splitTokens(before).map((text, idx) => ({
      id: `${base.id}-pre-${idx}`,
      text,
      isBug: false,
    })),
    { id: `${base.id}-bug`, text: bugText.trim(), isBug: true },
    ...splitTokens(after).map((text, idx) => ({
      id: `${base.id}-post-${idx}`,
      text,
      isBug: false,
    })),
  ];

  return ok({
    ...base,
    type: 'spot_the_bug',
    layout: raw.layout,
    segments,
    fixText: fixText.trim(),
  });
}

function normalizeShortAnswer(
  raw: Extract<LlmExercise, { type: 'short_answer' }>,
  base: BaseFields
): Result<z.infer<typeof ShortAnswerSchema>> {
  return ok({
    ...base,
    type: 'short_answer',
    placeholder: raw.placeholder,
    acceptedAnswers: raw.acceptedAnswers,
    caseSensitive: raw.caseSensitive,
  });
}

export function normalizeExercise(raw: LlmExercise, exerciseId: string): Result<Exercise> {
  const base: BaseFields = {
    id: exerciseId,
    conceptIds: raw.concepts.map((c) => c.key),
    xp: raw.xp,
    prompt: raw.prompt,
    contextSnippet: raw.contextSnippet,
    explanation: raw.explanation,
  };

  let transformed: Result<unknown>;

  switch (raw.type) {
    case 'multiple_choice':
      transformed = normalizeMultipleChoice(raw, base);
      break;
    case 'sequence_builder':
      transformed = normalizeSequenceBuilder(raw, base);
      break;
    case 'cloze_fill':
      transformed = normalizeClozeFill(raw, base);
      break;
    case 'match_pairs':
      transformed = normalizeMatchPairs(raw, base);
      break;
    case 'spot_the_bug':
      transformed = normalizeSpotTheBug(raw, base);
      break;
    case 'short_answer':
      transformed = normalizeShortAnswer(raw, base);
      break;
  }

  if (!transformed.ok) return transformed;

  const validated = ExerciseSchema.safeParse(transformed.value);
  if (!validated.success) {
    return err(`Exercise "${exerciseId}" failed validation: ${validated.error.message}`);
  }

  return ok(validated.data);
}