import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import * as schema from "./schema";
import { initializeFts } from "./fts";

export const storageRoot = path.resolve(process.env.UNIOS_STORAGE_DIR || "storage");
export const draftWorkspace = createHash("sha256").update(storageRoot).digest("hex");
export const artifactRoot = path.join(storageRoot, "artifacts");
const building = process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;
if (!building) mkdirSync(artifactRoot, { recursive: true });
const globalDb = globalThis as typeof globalThis & { uniosDb?: Database.Database };
function openDatabase(filename: string) {
  const sqlite = new Database(filename);
  try {
    sqlite.pragma("busy_timeout = 5000");
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");
    const migrations = readMigrationFiles({ migrationsFolder: path.resolve("drizzle") });
    sqlite.transaction(() => {
      sqlite.exec("CREATE TABLE IF NOT EXISTS __drizzle_migrations (id SERIAL PRIMARY KEY, hash TEXT NOT NULL, created_at NUMERIC)");
      const row = sqlite.prepare("SELECT MAX(created_at) AS timestamp FROM __drizzle_migrations").get() as { timestamp: number | null };
      const record = sqlite.prepare("INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)");
      for (const migration of migrations) {
        if (row.timestamp !== null && row.timestamp >= migration.folderMillis) continue;
        for (const statement of migration.sql) sqlite.exec(statement);
        record.run(migration.hash, migration.folderMillis);
      }
    }).immediate();
    initializeFts(sqlite);
    return sqlite;
  } catch (error) {
    sqlite.close();
    throw error;
  }
}
export function openWorkspace(root: string) {
  return openDatabase(path.join(root, "unios.db"));
}
// Next.js inspects routes in parallel during a build. Give each worker its own database.
export const sqlite = globalDb.uniosDb ??= building ? openDatabase(":memory:") : openWorkspace(storageRoot);
export const db = drizzle(sqlite, { schema });
