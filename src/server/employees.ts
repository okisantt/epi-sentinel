import "server-only";
import type { Employee } from "@/lib/types";
import { record, type Actor } from "./audit";
import { nowIso, today } from "./clock";
import { all, insert, one, run, tx, type Db } from "./db";
import { DomainError, notFound } from "./errors";

export type EmployeeInput = Pick<Employee, "registration" | "name" | "job_title" | "department" | "cost_center">;

const SELECT = `
  SELECT p.id, p.registration, p.name, p.job_title, p.department, p.cost_center, p.active,
         COALESCE(SUM(d.quantity > d.returned_quantity), 0) AS open_deliveries,
         COALESCE(SUM(d.quantity > d.returned_quantity AND d.replace_by < ?), 0) AS overdue
    FROM employees p LEFT JOIN deliveries d ON d.employee_id = p.id`;

export const listEmployees = (db: Db) =>
  all<Employee>(db, `${SELECT} GROUP BY p.id ORDER BY p.active DESC, p.name COLLATE NOCASE`, today());

export function getEmployee(db: Db, id: number): Employee {
  const row = one<Employee>(db, `${SELECT} WHERE p.id = ? GROUP BY p.id`, today(), id);
  if (!row) throw notFound("Colaborador");
  return row;
}

function assertFreeRegistration(db: Db, registration: string, except = 0) {
  if (one(db, "SELECT 1 FROM employees WHERE registration = ? AND id <> ?", registration, except)) {
    throw new DomainError(`A matrícula ${registration} já está em uso.`, 409, "registration");
  }
}

export function createEmployee(db: Db, actor: Actor, input: EmployeeInput) {
  return tx(db, () => {
    assertFreeRegistration(db, input.registration);
    const now = nowIso();
    const id = insert(
      db,
      `INSERT INTO employees (registration, name, job_title, department, cost_center, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      input.registration, input.name, input.job_title, input.department, input.cost_center, now, now,
    );
    record(db, actor, "criacao", "EMPLOYEE", id, { nome: input.name, matricula: input.registration, setor: input.department });
    return getEmployee(db, id);
  });
}

export function updateEmployee(db: Db, actor: Actor, id: number, input: EmployeeInput & { active: boolean }) {
  return tx(db, () => {
    const before = getEmployee(db, id);
    assertFreeRegistration(db, input.registration, id);
    if (!input.active && before.open_deliveries > 0) {
      throw new DomainError("Registre a devolução dos EPIs em uso antes de desligar o colaborador.", 422, "active");
    }
    run(
      db,
      `UPDATE employees SET registration = ?, name = ?, job_title = ?, department = ?, cost_center = ?, active = ?, updated_at = ?
        WHERE id = ?`,
      input.registration, input.name, input.job_title, input.department, input.cost_center, input.active ? 1 : 0, nowIso(), id,
    );
    record(db, actor, "atualizacao", "EMPLOYEE", id, { nome: input.name, setor: input.department, ativo: input.active });
    return getEmployee(db, id);
  });
}
