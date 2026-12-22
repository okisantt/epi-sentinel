import "server-only";
import type { Epi, EpiFlag } from "@/lib/types";
import { record, type Actor } from "./audit";
import { addDays, nowIso, today } from "./clock";
import { all, insert, one, run, tx, type Db } from "./db";
import { DomainError, notFound } from "./errors";

export type EpiInput = {
  name: string;
  category: string;
  ca_number: string;
  ca_expires_on: string;
  unit_cost_cents: number;
  min_stock: number;
  lifespan_days: number;
};

type EpiRow = Omit<Epi, "flags">;

const SELECT = `
  SELECT e.id, e.name, e.category, e.ca_number, e.ca_expires_on, e.unit_cost_cents, e.stock, e.min_stock,
         e.lifespan_days, e.active,
         COALESCE((SELECT SUM(d.quantity - d.returned_quantity) FROM deliveries d WHERE d.epi_id = e.id), 0) AS in_use
    FROM epis e`;

export function flagsOf(epi: Pick<Epi, "ca_expires_on" | "stock" | "min_stock">, day = today()): EpiFlag[] {
  const flags: EpiFlag[] = [];
  if (epi.ca_expires_on < day) flags.push("ca_vencido");
  else if (epi.ca_expires_on <= addDays(day, 7)) flags.push("ca_7");
  else if (epi.ca_expires_on <= addDays(day, 30)) flags.push("ca_30");
  if (epi.stock <= epi.min_stock) flags.push("estoque_baixo");
  return flags;
}

const withFlags = (row: EpiRow): Epi => ({ ...row, flags: flagsOf(row) });

export const listEpis = (db: Db) => all<EpiRow>(db, `${SELECT} ORDER BY e.active DESC, e.name COLLATE NOCASE`).map(withFlags);

export function getEpi(db: Db, id: number): Epi {
  const row = one<EpiRow>(db, `${SELECT} WHERE e.id = ?`, id);
  if (!row) throw notFound("EPI");
  return withFlags(row);
}

export function createEpi(db: Db, actor: Actor, input: EpiInput & { stock: number }) {
  return tx(db, () => {
    const now = nowIso();
    const id = insert(
      db,
      `INSERT INTO epis (name, category, ca_number, ca_expires_on, unit_cost_cents, stock, min_stock, lifespan_days, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.name, input.category, input.ca_number, input.ca_expires_on, input.unit_cost_cents,
      input.stock, input.min_stock, input.lifespan_days, now, now,
    );
    record(db, actor, "criacao", "EPI", id, { nome: input.name, ca: input.ca_number, validade_ca: input.ca_expires_on, estoque: input.stock });
    return getEpi(db, id);
  });
}

export function updateEpi(db: Db, actor: Actor, id: number, input: EpiInput & { active: boolean }) {
  return tx(db, () => {
    const before = getEpi(db, id);
    run(
      db,
      `UPDATE epis SET name = ?, category = ?, ca_number = ?, ca_expires_on = ?, unit_cost_cents = ?, min_stock = ?,
              lifespan_days = ?, active = ?, updated_at = ? WHERE id = ?`,
      input.name, input.category, input.ca_number, input.ca_expires_on, input.unit_cost_cents, input.min_stock,
      input.lifespan_days, input.active ? 1 : 0, nowIso(), id,
    );
    const after = getEpi(db, id);
    record(db, actor, "atualizacao", "EPI", id, { nome: after.name, ...changes(before, after) });
    return after;
  });
}

/** Entrada de compra ou ajuste de contagem. O motivo é obrigatório porque vai para a auditoria. */
export function adjustStock(db: Db, actor: Actor, id: number, change: number, reason: string) {
  return tx(db, () => {
    const epi = getEpi(db, id);
    const stock = epi.stock + change;
    if (stock < 0) throw new DomainError(`O estoque tem ${epi.stock} e não pode ficar negativo.`, 422, "change");
    run(db, "UPDATE epis SET stock = ?, updated_at = ? WHERE id = ?", stock, nowIso(), id);
    record(db, actor, "estoque", "EPI", id, { nome: epi.name, movimento: change, de: epi.stock, para: stock, motivo: reason });
    return getEpi(db, id);
  });
}

const WATCHED = ["name", "category", "ca_number", "ca_expires_on", "unit_cost_cents", "min_stock", "lifespan_days", "active"] as const;

function changes(before: Epi, after: Epi) {
  return Object.fromEntries(WATCHED.filter((key) => before[key] !== after[key]).map((key) => [key, `${before[key]} → ${after[key]}`]));
}
