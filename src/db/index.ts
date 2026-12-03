import Database from '@tauri-apps/plugin-sql';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import * as schema from './schema';

let tauriDb: Database | null = null;

async function getTauriDb() {
    if (!tauriDb) {
        tauriDb = await Database.load('sqlite:kotoba.db');
    }
    return tauriDb;
}

export const db = drizzle(
    async (sql, params, method) => {
        const sqlite = await getTauriDb();

        if (method === 'run') {
            await sqlite.execute(sql, params);
            return { rows: [] };
        }

        // Drizzle's sqlite-proxy expects rows as arrays of values in column order
        const rows = await sqlite.select<Record<string, unknown>[]>(sql, params);
        const formattedRows = rows.map((row) => Object.values(row));

        return method === 'get'
            ? { rows: formattedRows[0] ?? [] }
            : { rows: formattedRows };
    },
    { schema }
);