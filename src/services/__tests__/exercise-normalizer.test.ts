import { describe, expect, it } from 'vitest';
import type { LlmExercise } from '../../domain/import-schema';
import { normalizeExercise } from '../exercise-normalizer';

const BASE = {
  prompt: 'Pick the right answer',
  explanation: 'Because it is correct.',
  concepts: [{ key: 'vocab:test', front: 'テスト', back: 'test' }],
  xp: 15,
};

describe('normalizeExercise', () => {
  it('normalizes multiple_choice and maps correctIndex to correctOptionId', () => {
    const raw: LlmExercise = {
      ...BASE,
      type: 'multiple_choice',
      options: [
        { label: 'Alpha', sublabel: 'first' },
        { label: 'Beta' },
      ],
      correctIndex: 1,
    };

    const res = normalizeExercise(raw, 'ex-mc-1');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.type).toBe('multiple_choice');
    if (res.value.type !== 'multiple_choice') return;
    expect(res.value.conceptIds).toEqual(['vocab:test']);
    expect(res.value.options).toEqual([
      { id: 'ex-mc-1-opt-0', label: 'Alpha', sublabel: 'first' },
      { id: 'ex-mc-1-opt-1', label: 'Beta', sublabel: undefined },
    ]);
    expect(res.value.correctOptionId).toBe('ex-mc-1-opt-1');
  });

  it('returns error when multiple_choice correctIndex is out of bounds', () => {
    const raw: LlmExercise = {
      ...BASE,
      type: 'multiple_choice',
      options: [{ label: 'Only' }, { label: 'Two' }],
      correctIndex: 5,
    };

    const res = normalizeExercise(raw, 'ex-mc-bad');
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toContain('correctIndex 5 is out of bounds');
  });

  it('normalizes sequence_builder and deduplicates acceptedSequences', () => {
    const raw: LlmExercise = {
      ...BASE,
      type: 'sequence_builder',
      joinDelimiter: '',
      targetTokens: [{ text: '私' }, { text: 'は' }, { text: '学生' }],
      distractorTokens: [{ text: 'を' }],
      extraAcceptedSequences: ['私は学生', 'わたしは学生'],
    };

    const res = normalizeExercise(raw, 'ex-seq-1');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.type).toBe('sequence_builder');
    if (res.value.type !== 'sequence_builder') return;
    expect(res.value.acceptedSequences).toEqual(['私は学生', 'わたしは学生']);
    expect(res.value.distractorTokens).toEqual([{ text: 'を' }]);
  });

  it('normalizes cloze_fill with word bank choices when distractors are provided', () => {
    const raw: LlmExercise = {
      ...BASE,
      type: 'cloze_fill',
      template: '私{{は|わ}}学生{{です}}。',
      distractorChoices: ['を', 'が'],
    };

    const res = normalizeExercise(raw, 'ex-cloze-1');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.type).toBe('cloze_fill');
    if (res.value.type !== 'cloze_fill') return;
    expect(res.value.segments).toEqual([
      { kind: 'text', value: '私' },
      { kind: 'blank', blankId: 'ex-cloze-1-blank-1', acceptedValues: ['は', 'わ'] },
      { kind: 'text', value: '学生' },
      { kind: 'blank', blankId: 'ex-cloze-1-blank-3', acceptedValues: ['です'] },
      { kind: 'text', value: '。' },
    ]);
    expect(res.value.wordBankChoices).toEqual([
      { text: 'は' },
      { text: 'です' },
      { text: 'を' },
      { text: 'が' },
    ]);
  });

  it('attaches general annotations to cloze_fill text segments and wordBankChoices', () => {
    const raw: LlmExercise = {
      ...BASE,
      type: 'cloze_fill',
      template: 'わたし {{は|わ}} がくせい です。',
      distractorChoices: [{ text: 'を', annotation: 'object marker' }],
      annotations: {
        'わたし ': 'watashi',
        は: 'topic marker',
        ' がくせい です。': 'gakusei desu',
      },
    };

    const res = normalizeExercise(raw, 'ex-cloze-annotated');
    expect(res.ok).toBe(true);
    if (!res.ok || res.value.type !== 'cloze_fill') return;

    expect(res.value.segments).toEqual([
      { kind: 'text', value: 'わたし ', annotation: 'watashi' },
      { kind: 'blank', blankId: 'ex-cloze-annotated-blank-1', acceptedValues: ['は', 'わ'] },
      { kind: 'text', value: ' がくせい です。', annotation: 'gakusei desu' },
    ]);
    expect(res.value.wordBankChoices).toEqual([
      { text: 'は', annotation: 'topic marker' },
      { text: 'を', annotation: 'object marker' },
    ]);
  });

  it('omits wordBankChoices for cloze_fill without distractors and rejects templates without blanks', () => {
    const freeTextRaw: LlmExercise = {
      ...BASE,
      type: 'cloze_fill',
      template: 'Hello {{world}}',
      distractorChoices: [],
    };
    const freeRes = normalizeExercise(freeTextRaw, 'ex-cloze-free');
    expect(freeRes.ok).toBe(true);
    if (freeRes.ok && freeRes.value.type === 'cloze_fill') {
      expect(freeRes.value.wordBankChoices).toBeUndefined();
    }

    const noBlankRaw: LlmExercise = {
      ...BASE,
      type: 'cloze_fill',
      template: 'No blanks here',
      distractorChoices: [],
    };
    const badRes = normalizeExercise(noBlankRaw, 'ex-cloze-bad');
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.error).toContain('must contain at least one {{blank}}');
    }
  });

  it('normalizes match_pairs with indexed pair ids', () => {
    const raw: LlmExercise = {
      ...BASE,
      type: 'match_pairs',
      pairs: [
        { left: { text: '犬' }, right: { text: 'dog' } },
        { left: { text: '猫' }, right: { text: 'cat' } },
        { left: { text: '鳥' }, right: { text: 'bird' } },
      ],
    };

    const res = normalizeExercise(raw, 'ex-match-1');
    expect(res.ok).toBe(true);
    if (!res.ok || res.value.type !== 'match_pairs') return;

    expect(res.value.pairs.map((p) => p.id)).toEqual([
      'ex-match-1-pair-0',
      'ex-match-1-pair-1',
      'ex-match-1-pair-2',
    ]);
  });

  it('normalizes spot_the_bug in inline and multiline layouts and rejects missing markers', () => {
    const inlineRaw: LlmExercise = {
      ...BASE,
      type: 'spot_the_bug',
      layout: 'inline',
      markedText: '私は [[を => は]] 学生です',
      annotations: {
        私は: 'watashi wa',
        を: 'o',
      },
    };
    const inlineRes = normalizeExercise(inlineRaw, 'ex-bug-inline');
    expect(inlineRes.ok).toBe(true);
    if (inlineRes.ok && inlineRes.value.type === 'spot_the_bug') {
      expect(inlineRes.value.fixText).toBe('は');
      expect(inlineRes.value.segments).toEqual([
        { id: 'ex-bug-inline-pre-0', text: '私は', annotation: 'watashi wa', isBug: false },
        { id: 'ex-bug-inline-bug', text: 'を', annotation: 'o', isBug: true },
        { id: 'ex-bug-inline-post-0', text: '学生です', isBug: false },
      ]);
    }

    const multilineRaw: LlmExercise = {
      ...BASE,
      type: 'spot_the_bug',
      layout: 'multiline',
      markedText: 'line one\n[[wrong line => right line]]\nline three',
    };
    const multiRes = normalizeExercise(multilineRaw, 'ex-bug-multi');
    expect(multiRes.ok).toBe(true);
    if (multiRes.ok && multiRes.value.type === 'spot_the_bug') {
      expect(multiRes.value.segments.map((s) => ({ text: s.text, isBug: s.isBug }))).toEqual([
        { text: 'line one', isBug: false },
        { text: 'wrong line', isBug: true },
        { text: 'line three', isBug: false },
      ]);
    }

    const badRaw: LlmExercise = {
      ...BASE,
      type: 'spot_the_bug',
      layout: 'inline',
      markedText: 'no bug marker here',
    };
    const badRes = normalizeExercise(badRaw, 'ex-bug-bad');
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.error).toContain('[[bug => fix]]');
    }
  });

  it('normalizes short_answer preserving acceptedAnswers and caseSensitive', () => {
    const raw: LlmExercise = {
      ...BASE,
      type: 'short_answer',
      placeholder: 'Type romaji...',
      acceptedAnswers: ['ohayou', 'ohayo'],
      caseSensitive: true,
    };

    const res = normalizeExercise(raw, 'ex-sa-1');
    expect(res.ok).toBe(true);
    if (!res.ok || res.value.type !== 'short_answer') return;

    expect(res.value.placeholder).toBe('Type romaji...');
    expect(res.value.acceptedAnswers).toEqual(['ohayou', 'ohayo']);
    expect(res.value.caseSensitive).toBe(true);
  });
});
