import Database from '@tauri-apps/plugin-sql';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

let schemaReadyPromise: Promise<void> | null = null;

export const SCHEMA_STATEMENTS = [
  `PRAGMA foreign_keys = ON;`,
  `CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS units (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    order_index INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    icon TEXT
  );`,
  `CREATE TABLE IF NOT EXISTS lessons (
    id TEXT PRIMARY KEY,
    unit_id TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    order_index INTEGER NOT NULL,
    is_locked INTEGER NOT NULL DEFAULT 1,
    completed_count INTEGER NOT NULL DEFAULT 0,
    lecture_json TEXT
  );`,
  `CREATE TABLE IF NOT EXISTS exercises (
    id TEXT PRIMARY KEY,
    lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    vocab_item_id TEXT,
    order_index INTEGER NOT NULL,
    exercise_json TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS srs_cards (
    item_id TEXT PRIMARY KEY,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    due_date TEXT NOT NULL,
    stability REAL NOT NULL DEFAULT 0,
    difficulty REAL NOT NULL DEFAULT 0,
    reps INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_srs_due_date ON srs_cards(due_date);`,
  `CREATE TABLE IF NOT EXISTS daily_logs (
    study_date TEXT PRIMARY KEY,
    xp_earned INTEGER NOT NULL DEFAULT 0,
    lessons_completed INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE IF NOT EXISTS user_progress (
    id TEXT PRIMARY KEY,
    user_xp INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0
  );`,
];

export function ensureDbSchema(): Promise<void> {
  if (!isTauriRuntime()) {
    return Promise.resolve();
  }
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const sqlite = await Database.load('sqlite:kotoba.db');
      for (const stmt of SCHEMA_STATEMENTS) {
        await sqlite.execute(stmt);
      }
      // Safe additive migration for existing SQLite databases
      try {
        await sqlite.execute(`ALTER TABLE lessons ADD COLUMN lecture_json TEXT;`);
      } catch {
        // Column already exists
      }
    })();
  }
  return schemaReadyPromise;
}
