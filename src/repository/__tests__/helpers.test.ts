import { describe, expect, it } from 'vitest';
import { parseExerciseRows, parseLectureJson } from '../helpers';

describe('parseLectureJson', () => {
  it('parses valid agnostic lecture JSON with and without subtitle', () => {
    const raw = JSON.stringify({
      title: 'Functions',
      summary: 'Core function concepts',
      items: [
        { term: 'map()', subtitle: 'Array', meaning: 'Transforms each item', note: 'Returns a new array' },
        { term: 'Closure', meaning: 'Function bundled with its lexical scope' },
      ],
      tip: 'Prefer pure functions',
    });

    expect(parseLectureJson(raw)).toEqual({
      title: 'Functions',
      summary: 'Core function concepts',
      items: [
        { term: 'map()', subtitle: 'Array', meaning: 'Transforms each item', note: 'Returns a new array' },
        { term: 'Closure', meaning: 'Function bundled with its lexical scope' },
      ],
      tip: 'Prefer pure functions',
    });
  });

  it('normalizes legacy { hiragana, romaji, english } lecture JSON', () => {
    const raw = JSON.stringify({
      title: 'Particles',
      summary: 'Basic topic markers',
      items: [{ hiragana: 'は', romaji: 'wa', english: 'topic marker', note: 'Pronounced wa' }],
    });

    expect(parseLectureJson(raw)).toEqual({
      title: 'Particles',
      summary: 'Basic topic markers',
      items: [{ term: 'は', subtitle: 'wa', meaning: 'topic marker', note: 'Pronounced wa' }],
    });
  });

  it('returns null for null, undefined, empty string, invalid JSON, or invalid schema', () => {
    expect(parseLectureJson(null)).toBeNull();
    expect(parseLectureJson(undefined)).toBeNull();
    expect(parseLectureJson('')).toBeNull();
    expect(parseLectureJson('{broken')).toBeNull();
    expect(parseLectureJson(JSON.stringify({ title: 'Missing items' }))).toBeNull();
  });
});

describe('parseExerciseRows', () => {
  it('keeps valid exercises and skips malformed JSON or schema-invalid rows', () => {
    const validExercise = {
      id: 'ex-1',
      type: 'short_answer',
      conceptIds: ['vocab:hi'],
      xp: 10,
      prompt: 'Translate hi',
      explanation: 'hi means day/sun',
      acceptedAnswers: ['day', 'sun'],
      caseSensitive: false,
    };

    const result = parseExerciseRows([
      { exerciseJson: JSON.stringify(validExercise) },
      { exerciseJson: '{invalid json' },
      { exerciseJson: JSON.stringify({ id: 'bad', type: 'unknown_type' }) },
    ]);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(validExercise);
  });
});
