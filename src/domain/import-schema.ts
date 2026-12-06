import { z } from 'zod';
import { TokenSchema } from './exercise';

export const ConceptSeedSchema = z.object({
    key: z.string().min(1),
    front: z.string().min(1),
    back: z.string().min(1),
});

const BaseLlmExercise = z.object({
    prompt: z.string().min(1),
    contextSnippet: z.string().optional(),
    explanation: z.string().min(1),
    concepts: z.array(ConceptSeedSchema).default([]),
    xp: z.number().int().positive().default(10),
});

export const LlmMultipleChoiceSchema = BaseLlmExercise.extend({
    type: z.literal('multiple_choice'),
    options: z
        .array(z.object({ label: z.string().min(1), sublabel: z.string().optional() }))
        .min(2),
    correctIndex: z.number().int().min(0),
});

export const LlmSequenceBuilderSchema = BaseLlmExercise.extend({
    type: z.literal('sequence_builder'),
    joinDelimiter: z.string().default(' '),
    targetTokens: z.array(TokenSchema).min(2),
    distractorTokens: z.array(TokenSchema).default([]),
    extraAcceptedSequences: z.array(z.string()).default([]),
});

export const LlmClozeFillSchema = BaseLlmExercise.extend({
    type: z.literal('cloze_fill'),
    template: z.string().min(1), // Uses {{answer1|answer2}} syntax
    distractorChoices: z.array(z.union([z.string(), TokenSchema])).default([]),
    annotations: z.record(z.string(), z.string()).optional(),
});

export const LlmMatchPairsSchema = BaseLlmExercise.extend({
    type: z.literal('match_pairs'),
    pairs: z.array(z.object({ left: TokenSchema, right: TokenSchema })).min(3).max(6),
});

export const LlmSpotTheBugSchema = BaseLlmExercise.extend({
    type: z.literal('spot_the_bug'),
    layout: z.enum(['inline', 'multiline']).default('inline'),
    markedText: z.string().min(1), // Uses [[bug => fix]] syntax
    annotations: z.record(z.string(), z.string()).optional(),
});

export const LlmShortAnswerSchema = BaseLlmExercise.extend({
    type: z.literal('short_answer'),
    placeholder: z.string().optional(),
    acceptedAnswers: z.array(z.string().min(1)).min(1),
    caseSensitive: z.boolean().default(false),
});

export const LlmExerciseSchema = z.discriminatedUnion('type', [
    LlmMultipleChoiceSchema,
    LlmSequenceBuilderSchema,
    LlmClozeFillSchema,
    LlmMatchPairsSchema,
    LlmSpotTheBugSchema,
    LlmShortAnswerSchema,
]);

const AgnosticLectureItemSchema = z.object({
    term: z.string().min(1),
    subtitle: z.string().min(1).optional(),
    meaning: z.string().min(1),
    note: z.string().optional(),
});

const LegacyJapaneseLectureItemSchema = z.object({
    hiragana: z.string().min(1),
    romaji: z.string().min(1).optional(),
    english: z.string().min(1),
    note: z.string().optional(),
});

export const LectureItemSchema = z
    .union([AgnosticLectureItemSchema, LegacyJapaneseLectureItemSchema])
    .transform((item): z.infer<typeof AgnosticLectureItemSchema> => {
        if ('term' in item) {
            return item;
        }
        return {
            term: item.hiragana,
            subtitle: item.romaji,
            meaning: item.english,
            note: item.note,
        };
    });

export const LessonLectureSchema = z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    items: z.array(LectureItemSchema).min(1),
    tip: z.string().optional(),
});

export const LlmCourseBundleSchema = z.object({
    subject: z.string().min(1),
    unitTitle: z.string().min(1),
    unitDescription: z.string().optional(),
    unitIcon: z.string().optional(),
    unitType: z.string().default('standard'),
    lessons: z
        .array(
            z.object({
                title: z.string().min(1),
                type: z.string().default('standard'),
                lecture: LessonLectureSchema,
                exercises: z.array(LlmExerciseSchema).min(10),
            })
        )
        .min(1),
});

export type LectureItem = z.infer<typeof LectureItemSchema>;
export type LessonLecture = z.infer<typeof LessonLectureSchema>;
export type LlmExercise = z.infer<typeof LlmExerciseSchema>;
export type LlmCourseBundle = z.infer<typeof LlmCourseBundleSchema>;
export type ConceptSeed = z.infer<typeof ConceptSeedSchema>;