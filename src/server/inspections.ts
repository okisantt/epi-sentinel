import "server-only";
import type { Inspection, InspectionItem } from "@/lib/types";
import { record, type Actor } from "./audit";
import { nowIso, today } from "./clock";
import { all, insert, one, run, tx, type Db } from "./db";
import { DomainError, notFound } from "./errors";

export type InspectionInput = {
  title: string;
  location: string;
  inspected_on: string;
  notes: string;
  items: { description: string; conform: boolean }[];
};

export function listInspections(db: Db): Inspection[] {
  const rows = all<Omit<Inspection, "items" | "open">>(
    db,
    `SELECT i.id, i.title, i.location, i.inspected_on, i.notes, u.name AS inspector
       FROM inspections i JOIN users u ON u.id = i.inspector_id ORDER BY i.inspected_on DESC, i.id DESC`,
  );
  const items = all<InspectionItem>(
    db,
    "SELECT id, inspection_id, description, conform, correction, resolved_on FROM inspection_items ORDER BY id",
  );
  const byInspection = Map.groupBy(items, (item) => item.inspection_id);
  return rows.map((row) => {
    const own = byInspection.get(row.id) ?? [];
    return { ...row, items: own, open: own.filter((item) => !item.conform && !item.resolved_on).length };
  });
}

export function createInspection(db: Db, actor: Actor & { id: number }, input: InspectionInput) {
  return tx(db, () => {
    if (input.inspected_on > today()) throw new DomainError("A data da inspeção não pode ser futura.", 422, "inspected_on");
    const id = insert(
      db,
      "INSERT INTO inspections (title, location, inspected_on, notes, inspector_id, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      input.title, input.location, input.inspected_on, input.notes, actor.id, nowIso(),
    );
    for (const item of input.items) {
      insert(db, "INSERT INTO inspection_items (inspection_id, description, conform) VALUES (?, ?, ?)", id, item.description, item.conform ? 1 : 0);
    }
    record(db, actor, "criacao", "INSPECTION", id, {
      titulo: input.title, local: input.location, itens: input.items.length, nao_conformidades: input.items.filter((item) => !item.conform).length,
    });
    return id;
  });
}

/** Fecha uma não conformidade. A correção aplicada é obrigatória. */
export function resolveItem(db: Db, actor: Actor & { id: number }, itemId: number, correction: string) {
  return tx(db, () => {
    const item = one<InspectionItem & { title: string }>(
      db,
      "SELECT t.*, i.title FROM inspection_items t JOIN inspections i ON i.id = t.inspection_id WHERE t.id = ?",
      itemId,
    );
    if (!item) throw notFound("Item de inspeção");
    if (item.conform) throw new DomainError("Este item já está conforme.", 409);
    if (item.resolved_on) throw new DomainError("Esta não conformidade já foi corrigida.", 409);
    run(db, "UPDATE inspection_items SET correction = ?, resolved_on = ?, resolved_by = ? WHERE id = ?", correction, today(), actor.id, itemId);
    record(db, actor, "correcao", "INSPECTION", item.inspection_id, { inspecao: item.title, item: item.description, correcao: correction });
  });
}
