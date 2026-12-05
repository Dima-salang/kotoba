import { describe, expect, it } from 'vitest';
import { parseCourseBundle } from '../course-importer';

function makeExercise(idx: number, conceptKey: string, front: string, back: string) {
  return {
    type: 'multiple_choice',
    prompt: `Prompt ${idx}`,
    options: [{ label: back }, { label: 'Other' }],
    correctIndex: 0,
    explanation: `Explanation ${idx}`,
    concepts: [{ key: conceptKey, front, back }],
  };
}

function makeValidBundle(overrides: Record<string, unknown> = {}) {
  return {
    subject: 'Japanese Basics',
    unitTitle: 'Unit One!',
    unitDescription: 'Starter unit',
    unitIcon: 'book',
    lessons: [
      {
        title: 'Lesson A',
        type: 'vocab',
        lecture: {
          title: 'Lesson A',
          summary: 'Summary A',
          items: [{ hiragana: 'いぬ', romaji: 'inu', english: 'dog' }],
        },
        exercises: Array.from({ length: 10 }, (_, idx) =>
          makeExercise(idx + 1, 'vocab:inu', '犬 (inu)', 'dog')
        ),
      },
      {
        title: 'Lesson B',
        type: 'vocab',
        lecture: {
          title: 'Lesson B',
          summary: 'Summary B',
          items: [{ hiragana: 'ねこ', romaji: 'neko', english: 'cat' }],
        },
        exercises: Array.from({ length: 10 }, (_, idx) =>
          makeExercise(idx + 1, idx === 0 ? 'vocab:inu' : 'vocab:neko', '猫 (neko)', 'cat')
        ),
      },
    ],
    ...overrides,
  };
}

describe('parseCourseBundle', () => {
  it('strips markdown code fences, slugifies IDs, and deduplicates concepts', () => {
    const raw = `\`\`\`json\n${JSON.stringify(makeValidBundle())}\n\`\`\``;
    const res = parseCourseBundle(raw);

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.subjectId).toBe('japanese-basics');
    expect(res.value.unitId).toBe('japanese-basics-unit-one');
    expect(res.value.lessons).toHaveLength(2);
    expect(res.value.lessons[0].id).toBe('japanese-basics-unit-one-lesson-a');
    expect(res.value.lessons[0].exercises[0].data.id).toBe('japanese-basics-unit-one-lesson-a-ex1');
    expect(res.value.lessons[1].id).toBe('japanese-basics-unit-one-lesson-b');
    expect(res.value.concepts.map((c) => c.key)).toEqual(['vocab:inu', 'vocab:neko']);
  });

  it('returns an error on invalid JSON syntax', () => {
    const res = parseCourseBundle('{ not valid json');
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toContain('Invalid JSON syntax');
  });

  it('returns a schema error with field path when bundle shape is invalid', () => {
    const res = parseCourseBundle(JSON.stringify({ subject: '', lessons: [] }));
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toContain('Schema error');
  });

  it('propagates exercise normalization errors', () => {
    const badBundle = makeValidBundle();
    badBundle.lessons[0].exercises[0] = {
      ...badBundle.lessons[0].exercises[0],
      correctIndex: 99,
    };

    const res = parseCourseBundle(JSON.stringify(badBundle));
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toContain('correctIndex 99 is out of bounds');
  });
});
