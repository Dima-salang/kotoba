import { z } from 'zod';

// Optional inline annotation (e.g., furigana above kanji, or tooltip note on a term)
export const TokenSchema = z.object({
    text: z.string(),
    annotation: z.string().optional(),
});

const BaseExerciseSchema = z.object({
    id: z.string(),
    conceptIds: z.array(z.string()).default([]), // Links to srs_cards.item_id
    xp: z.number().int().positive().default(10),
    prompt: z.string(),
    contextSnippet: z.string().optional(), // Optional code block, formula, or reading passage
    explanation: z.string(),               // Shown in the slide-up drawer after answering
});

// 1. Multiple Choice (Concepts, Nuance, Audio/Visual ID)
export const MultipleChoiceSchema = BaseExerciseSchema.extend({
    type: z.literal('multiple_choice'),
    options: z.array(
        z.object({
            id: z.string(),
            label: z.string(),
            sublabel: z.string().optional(),
        })
    ),
    correctOptionId: z.string(),
});

// 2. Sequence Builder (Word Banks, Code Lines, Process Steps)
export const SequenceBuilderSchema = BaseExerciseSchema.extend({
    type: z.literal('sequence_builder'),
    joinDelimiter: z.string().default(' '), // "" for Japanese sentences, "\n" for code blocks, " -> " for pipelines
    targetTokens: z.array(TokenSchema),
    distractorTokens: z.array(TokenSchema).default([]),
    acceptedSequences: z.array(z.string()), // Normalized full answers
});

// 3. Cloze Fill (Fill-in-the-Blank Slots)
export const ClozeFillSchema = BaseExerciseSchema.extend({
    type: z.literal('cloze_fill'),
    segments: z.array(
        z.discriminatedUnion('kind', [
            z.object({ kind: z.literal('text'), value: z.string(), annotation: z.string().optional() }),
            z.object({
                kind: z.literal('blank'),
                blankId: z.string(),
                acceptedValues: z.array(z.string()),
            }),
        ])
    ),
    // If provided, renders clickable word-bank pills; if omitted, renders text inputs
    wordBankChoices: z.array(z.union([z.string(), TokenSchema])).optional(),
});

// 4. Match Pairs (Rapid Term-to-Definition / Left-to-Right Grid)
export const MatchPairsSchema = BaseExerciseSchema.extend({
    type: z.literal('match_pairs'),
    pairs: z
        .array(
            z.object({
                id: z.string(),
                left: TokenSchema,
                right: TokenSchema,
            })
        )
        .min(3)
        .max(6),
});

// 5. Spot the Bug (Tap the Flawed Token / Line)
export const SpotTheBugSchema = BaseExerciseSchema.extend({
    type: z.literal('spot_the_bug'),
    layout: z.enum(['inline', 'multiline']).default('inline'), // 'inline' for sentences, 'multiline' for code/proofs
    segments: z.array(
        z.object({
            id: z.string(),
            text: z.string(),
            annotation: z.string().optional(),
            isBug: z.boolean(),
        })
    ),
    fixText: z.string(), // Shown upon submission to reveal the corrected segment
});

// 6. Short Answer (Free-Text / Formula / Conjugation Recall)
export const ShortAnswerSchema = BaseExerciseSchema.extend({
    type: z.literal('short_answer'),
    placeholder: z.string().optional(),
    acceptedAnswers: z.array(z.string()),
    caseSensitive: z.boolean().default(false),
});

// Master Union
export const ExerciseSchema = z.discriminatedUnion('type', [
    MultipleChoiceSchema,
    SequenceBuilderSchema,
    ClozeFillSchema,
    MatchPairsSchema,
    SpotTheBugSchema,
    ShortAnswerSchema,
]);

export type Token = z.infer<typeof TokenSchema>;
export type Exercise = z.infer<typeof ExerciseSchema>;