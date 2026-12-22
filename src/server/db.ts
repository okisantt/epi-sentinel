import "server-only";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { MIGRATIONS } from "./schema";

export type Db = DatabaseSync;

export function openDb(file: string): Db {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 4000");
  migrate(db);
  return db;
}

function migrate(db: Db) {
  const { user_version: current } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let version = current; version < MIGRATIONS.length; version++) {
    tx(db, () => {
      db.exec(MIGRATIONS[version]);
      db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

/** Uma conexão por processo. O globalThis evita abrir outra a cada recarga em desenvolvimento. */
const holder = globalThis as unknown as { __epiSentinelDb?: Db };

export function getDb(): Db {
  holder.__epiSentinelDb ??= openDb(resolve(/*turbopackIgnore: true*/ process.env.DATABASE_FILE || "./data/epi-sentinel.db"));
  return holder.__epiSentinelDb;
}

/** Roda tudo ou nada. Entrega, baixa no estoque e auditoria sempre entram juntas. */
export function tx<T>(db: Db, run: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = run();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

// O node:sqlite devolve objetos sem protótipo, que o React não aceita como props. O spread resolve.
export const all = <T>(db: Db, sql: string, ...params: SQLInputValue[]): T[] =>
  db.prepare(sql).all(...params).map((row) => ({ ...row }) as T);

export const one = <T>(db: Db, sql: string, ...params: SQLInputValue[]): T | undefined => {
  const row = db.prepare(sql).get(...params);
  return row ? ({ ...row } as T) : undefined;
};

export const run = (db: Db, sql: string, ...params: SQLInputValue[]) => db.prepare(sql).run(...params);

export const insert = (db: Db, sql: string, ...params: SQLInputValue[]) =>
  Number(run(db, sql, ...params).lastInsertRowid);
