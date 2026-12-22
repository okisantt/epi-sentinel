import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { nowIso } from "./clock";
import { all, insert, one, type Db } from "./db";

export type Actor = { id: number | null; name: string };
export type AuditAction = "login" | "criacao" | "atualizacao" | "entrega" | "devolucao" | "estoque" | "correcao" | "exportacao";
export type AuditEntity = "AUTH" | "EPI" | "DELIVERY" | "EMPLOYEE" | "INSPECTION" | "USER" | "REPORT";
export type AuditDetails = Record<string, string | number | boolean | null>;

export type AuditRow = {
  id: number;
  at: string;
  user_id: number | null;
  user_name: string;
  action: AuditAction;
  entity: AuditEntity;
  entity_id: number | null;
  details: string;
  prev_hash: string;
  hash: string;
};

export type AuditCheck = { ok: boolean; total: number; brokenAt: number | null; head: string };

const GENESIS = "0".repeat(64);
let cachedKey: Buffer | undefined;

/** A chave vem de AUDIT_KEY. Sem ela, uma chave aleatória é criada uma vez, fora do banco. */
function auditKey(): Buffer {
  if (cachedKey) return cachedKey;
  if (process.env.AUDIT_KEY) return (cachedKey = Buffer.from(process.env.AUDIT_KEY, "utf8"));
  const file = resolve(/*turbopackIgnore: true*/ dirname(process.env.DATABASE_FILE || "./data/epi-sentinel.db"), "audit.key");
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
  }
  return (cachedKey = Buffer.from(readFileSync(file, "utf8").trim(), "utf8"));
}

type Sealed = Pick<AuditRow, "at" | "user_id" | "user_name" | "action" | "entity" | "entity_id" | "details" | "prev_hash">;

const seal = (row: Sealed) =>
  createHmac("sha256", auditKey())
    .update(
      JSON.stringify([row.prev_hash, row.at, row.user_id, row.user_name, row.action, row.entity, row.entity_id, row.details]),
    )
    .digest("hex");

/** Cada registro carrega o selo do anterior: mudar uma linha quebra todas as seguintes. */
export function record(
  db: Db,
  actor: Actor,
  action: AuditAction,
  entity: AuditEntity,
  entityId: number | null,
  details: AuditDetails,
) {
  const last = one<{ hash: string }>(db, "SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1");
  const row: Sealed = {
    at: nowIso(),
    user_id: actor.id,
    user_name: actor.name,
    action,
    entity,
    entity_id: entityId,
    details: JSON.stringify(details),
    prev_hash: last?.hash ?? GENESIS,
  };
  return insert(
    db,
    `INSERT INTO audit_log (at, user_id, user_name, action, entity, entity_id, details, prev_hash, hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    row.at, row.user_id, row.user_name, row.action, row.entity, row.entity_id, row.details, row.prev_hash, seal(row),
  );
}

/** Refaz a cadeia do começo ao fim e aponta o primeiro registro que não bate. */
export function verifyAudit(db: Db): AuditCheck {
  const rows = all<AuditRow>(db, "SELECT * FROM audit_log ORDER BY id");
  let previous = GENESIS;
  for (const row of rows) {
    const expected = Buffer.from(seal({ ...row, prev_hash: previous }), "hex");
    const stored = Buffer.from(row.hash, "hex");
    const intact = row.prev_hash === previous && stored.length === expected.length && timingSafeEqual(stored, expected);
    if (!intact) return { ok: false, total: rows.length, brokenAt: row.id, head: previous };
    previous = row.hash;
  }
  return { ok: true, total: rows.length, brokenAt: null, head: previous };
}

export type AuditFilter = { entity?: string; action?: string; search?: string; limit?: number; before?: number };

export function listAudit(db: Db, filter: AuditFilter = {}) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (filter.entity) { where.push("entity = ?"); params.push(filter.entity); }
  if (filter.action) { where.push("action = ?"); params.push(filter.action); }
  if (filter.before) { where.push("id < ?"); params.push(filter.before); }
  if (filter.search) {
    where.push("(details LIKE ? ESCAPE '\\' OR user_name LIKE ? ESCAPE '\\')");
    const like = `%${filter.search.replace(/[\\%_]/g, "\\$&")}%`;
    params.push(like, like);
  }
  return all<AuditRow>(
    db,
    `SELECT * FROM audit_log ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY id DESC LIMIT ?`,
    ...params,
    Math.min(filter.limit ?? 50, 500),
  );
}
