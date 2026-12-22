import { insertUser, type Role } from "@/server/auth";
import { clock } from "@/server/clock";
import { openDb, type Db } from "@/server/db";
import { createEmployee } from "@/server/employees";
import { createEpi, type EpiInput } from "@/server/epis";

process.env.AUDIT_KEY = "chave-de-teste";
process.env.APP_TIMEZONE = "America/Sao_Paulo";

export const setNow = (iso: string) => { clock.now = () => new Date(iso); };

/** Banco em memória com um administrador, um colaborador e um EPI. */
export function setup(epi: Partial<EpiInput & { stock: number }> = {}) {
  setNow("2026-03-10T15:00:00Z");
  const db = openDb(":memory:");
  const admin = { id: user(db, "admin"), name: "Administrador" };
  const employee = createEmployee(db, admin, { registration: "1001", name: "Ana Ribeiro", job_title: "Operadora", department: "Produção", cost_center: "PROD001" });
  const glove = createEpi(db, admin, {
    name: "Luva de vaqueta", category: "Mãos e braços", ca_number: "90005", ca_expires_on: "2026-12-31",
    unit_cost_cents: 1850, stock: 10, min_stock: 3, lifespan_days: 60, ...epi,
  });
  return { db, admin, employee, epi: glove };
}

export const user = (db: Db, role: Role, email = `${role}@teste.com`, passwordHash = "scrypt$x") =>
  insertUser(db, { id: null, name: "Sistema" }, { name: role, email, role, passwordHash });
