import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

const { identifier } = JSON.parse(
    readFileSync(resolve(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8')
) as { identifier: string };

// plugin-sql resolves a relative sqlite path against Tauri's AppConfig directory.
function appConfigDir(bundleIdentifier: string): string {
    if (process.platform === 'win32') {
        return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), bundleIdentifier);
    }
    if (process.platform === 'darwin') {
        return join(homedir(), 'Library', 'Application Support', bundleIdentifier);
    }
    return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), bundleIdentifier);
}

export default defineConfig({
    schema: './src/db/schema.ts',
    out: './src-tauri/migrations',
    dialect: 'sqlite',
    dbCredentials: {
        url: process.env.DATABASE_URL ?? join(appConfigDir(identifier), 'kotoba.db'),
    },
});
