import "server-only";
import type { Delivery } from "@/lib/types";
import { record, type Actor } from "./audit";
import { addDays, nowIso, today } from "./clock";
import { all, insert, one, run, tx, type Db } from "./db";
import { getEmployee } from "./employees";
import { getEpi } from "./epis";
import { DomainError, notFound } from "./errors";

export type DeliveryInput = { epi_id: number; employee_id: number; quantity: number; delivered_on: string; notes: string };
export type Condition = "bom" | "danificado" | "extraviado";
export type ReturnInput = { quantity: number; condition: Condition; notes: string };
export type DeliveryReturn = ReturnInput & { delivery_id: number; returned_on: string };

const SELECT = `
  SELECT d.id, d.epi_id, e.name AS epi_name, d.employee_id, p.name AS employee_name, p.registration, p.department,
         p.cost_center, d.quantity, d.returned_quantity, d.unit_cost_cents, d.ca_number, d.delivered_on, d.replace_by, d.notes,
         CASE WHEN d.returned_quantity = d.quantity THEN 'devolvida' WHEN d.replace_by < ? THEN 'trocar' ELSE 'em_uso' END AS status
    FROM deliveries d JOIN epis e ON e.id = d.epi_id JOIN employees p ON p.id = d.employee_id`;

export const listDeliveries = (db: Db) => all<Delivery>(db, `${SELECT} ORDER BY d.delivered_on DESC, d.id DESC`, today());

export const deliveriesOf = (db: Db, employeeId: number) =>
  all<Delivery>(db, `${SELECT} WHERE d.employee_id = ? ORDER BY d.delivered_on, d.id`, today(), employeeId);

export const returnsOf = (db: Db, employeeId: number) =>
  all<DeliveryReturn>(
    db,
    `SELECT r.delivery_id, r.quantity, r.condition, r.notes, r.returned_on
       FROM delivery_returns r JOIN deliveries d ON d.id = r.delivery_id WHERE d.employee_id = ? ORDER BY r.id`,
    employeeId,
  );

export function getDelivery(db: Db, id: number): Delivery {
  const row = one<Delivery>(db, `${SELECT} WHERE d.id = ?`, today(), id);
  if (!row) throw notFound("Registro de entrega");
  return row;
}

/**
 * Entrega de EPI. A NR-6 manda fornecer somente EPI aprovado e registrar o fornecimento,
 * então CA vencido bloqueia a entrega em vez de só avisar.
 */
export function deliver(db: Db, actor: Actor & { id: number }, input: DeliveryInput) {
  return tx(db, () => {
    const epi = getEpi(db, input.epi_id);
    const employee = getEmployee(db, input.employee_id);
    if (!epi.active) throw new DomainError(`${epi.name} está inativo no cadastro.`, 422, "epi_id");
    if (!employee.active) throw new DomainError(`${employee.name} está inativo no cadastro.`, 422, "employee_id");
    if (input.delivered_on > today()) throw new DomainError("A data da entrega não pode ser futura.", 422, "delivered_on");
    if (epi.ca_expires_on < input.delivered_on) {
      throw new DomainError(`O CA ${epi.ca_number} venceu. Atualize o cadastro antes de entregar ${epi.name}.`, 422, "epi_id");
    }
    if (epi.stock < input.quantity) {
      throw new DomainError(`O estoque de ${epi.name} tem ${epi.stock}.`, 422, "quantity");
    }

    run(db, "UPDATE epis SET stock = stock - ?, updated_at = ? WHERE id = ?", input.quantity, nowIso(), epi.id);
    // Custo e CA ficam copiados na entrega: mudar o cadastro depois não reescreve o histórico.
    const id = insert(
      db,
      `INSERT INTO deliveries (epi_id, employee_id, quantity, unit_cost_cents, ca_number, delivered_on, replace_by, notes, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      epi.id, employee.id, input.quantity, epi.unit_cost_cents, epi.ca_number, input.delivered_on,
      addDays(input.delivered_on, epi.lifespan_days), input.notes, actor.id, nowIso(),
    );
    record(db, actor, "entrega", "DELIVERY", id, {
      colaborador: employee.name, epi: epi.name, quantidade: input.quantity, ca: epi.ca_number, trocar_ate: addDays(input.delivered_on, epi.lifespan_days),
    });
    return getDelivery(db, id);
  });
}

/** Devolução parcial ou total. Só o que volta em bom estado retorna ao estoque. */
export function giveBack(db: Db, actor: Actor & { id: number }, id: number, input: ReturnInput) {
  return tx(db, () => {
    const delivery = getDelivery(db, id);
    const open = delivery.quantity - delivery.returned_quantity;
    if (open === 0) throw new DomainError("Esta entrega já foi devolvida por completo.", 409);
    if (input.quantity > open) throw new DomainError(`Faltam devolver ${open}.`, 422, "quantity");

    run(db, "UPDATE deliveries SET returned_quantity = returned_quantity + ? WHERE id = ?", input.quantity, id);
    insert(
      db,
      "INSERT INTO delivery_returns (delivery_id, quantity, condition, notes, returned_on, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      id, input.quantity, input.condition, input.notes, today(), actor.id,
    );
    if (input.condition === "bom") {
      run(db, "UPDATE epis SET stock = stock + ?, updated_at = ? WHERE id = ?", input.quantity, nowIso(), delivery.epi_id);
    }
    record(db, actor, "devolucao", "DELIVERY", id, {
      colaborador: delivery.employee_name, epi: delivery.epi_name, quantidade: input.quantity, estado: input.condition, voltou_ao_estoque: input.condition === "bom",
    });
    return getDelivery(db, id);
  });
}
