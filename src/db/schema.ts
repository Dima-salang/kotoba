import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';
// units


export const subjects = sqliteTable('subjects', {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
})

export const units = sqliteTable('units', {
    id: text('id').primaryKey(), // e.g., 'unit-1'
    subjectId: text('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
    orderIndex: integer('order_index').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    icon: text('icon'),
});

export const lessons = sqliteTable('lessons', {
    id: text('id').primaryKey(), // e.g., 'unit-1-lesson-1'
    unitId: text('unit_id')
        .notNull()
        .references(() => units.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    type: text('type').notNull(),
    orderIndex: integer('order_index').notNull(),
    isLocked: integer('is_locked', { mode: 'boolean' }).notNull().default(true),
    completedCount: integer('completed_count').notNull().default(0),
    lectureJson: text('lecture_json'),
});

export const exercises = sqliteTable('exercises', {
    id: text('id').primaryKey(),
    lessonId: text('lesson_id')
        .notNull()
        .references(() => lessons.id, { onDelete: 'cascade' }),
    vocabItemId: text('vocab_item_id'), // Links drill to srs_cards.item_id
    orderIndex: integer('order_index').notNull(),
    exerciseJson: text('exercise_json').notNull(),
});

export const srsCards = sqliteTable(
    'srs_cards',
    {
        itemId: text('item_id').primaryKey(), // e.g., 'verb:ikimasu'
        front: text('front').notNull(),
        back: text('back').notNull(),
        dueDate: text('due_date').notNull(), // ISO-8601 UTC string for clean sorting
        stability: real('stability').notNull().default(0),
        difficulty: real('difficulty').notNull().default(0),
        reps: integer('reps').notNull().default(0),
        lapses: integer('lapses').notNull().default(0),
        createdAt: text('created_at').notNull(),
    },
    (table) => [index('idx_srs_due_date').on(table.dueDate)]
);

export const dailyLogs = sqliteTable('daily_logs', {
    studyDate: text('study_date').primaryKey(), // 'YYYY-MM-DD'
    xpEarned: integer('xp_earned').notNull().default(0),
    lessonsCompleted: integer('lessons_completed').notNull().default(0),
});


// user progress
export const userProgress = sqliteTable('user_progress', {
    id: text('id').primaryKey(),
    userXP: integer('user_xp').notNull().default(0),
    userLevel: integer('user_level').notNull().default(1),
    streak: integer('streak').notNull().default(0),
})