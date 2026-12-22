import "server-only";
import { formatDay, formatStamp } from "@/lib/format";
import { ACTION_LABEL, ENTITY_LABEL, FLAG_LABEL, STATUS_LABEL } from "@/lib/labels";
import { listAudit, record, type Actor } from "./audit";
import { today } from "./clock";
import { all, type Db } from "./db";
import { listDeliveries } from "./deliveries";
import { listEpis } from "./epis";

export const REPORTS = ["entregas", "epis", "auditoria"] as const;
export type ReportName = (typeof REPORTS)[number];

/**
 * CSV que o Excel em português abre direto: separador ";", vírgula decimal e BOM.
 * Texto que começa com = + - @ ganha um apóstrofo, para o Excel não rodar como fórmula.
 */
export function toCsv(header: string[], rows: (string | number)[][]) {
  const cell = (value: string | number) => {
    const text = typeof value === "number" ? String(value).replace(".", ",") : /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

export function buildReport(db: Db, actor: Actor, name: ReportName) {
  const csv = BUILDERS[name](db);
  record(db, actor, "exportacao", "REPORT", null, { relatorio: name });
  return { csv, filename: `epi-sentinel-${name}-${today()}.csv` };
}

const BUILDERS: Record<ReportName, (db: Db) => string> = {
  entregas: (db) =>
    toCsv(
      ["Data", "Matrícula", "Colaborador", "Setor", "Centro de custo", "EPI", "CA", "Quantidade", "Devolvido", "Custo unitário (R$)", "Trocar até", "Situação"],
      listDeliveries(db).map((d) => [
        formatDay(d.delivered_on), d.registration, d.employee_name, d.department, d.cost_center, d.epi_name, d.ca_number,
        d.quantity, d.returned_quantity, d.unit_cost_cents / 100, formatDay(d.replace_by), STATUS_LABEL[d.status],
      ]),
    ),
  epis: (db) =>
    toCsv(
      ["EPI", "Categoria", "CA", "Validade do CA", "Estoque", "Estoque mínimo", "Em uso", "Custo unitário (R$)", "Vida útil (dias)", "Avisos"],
      listEpis(db).map((e) => [
        e.name, e.category, e.ca_number, formatDay(e.ca_expires_on), e.stock, e.min_stock, e.in_use, e.unit_cost_cents / 100,
        e.lifespan_days, e.flags.map((flag) => FLAG_LABEL[flag]).join(", "),
      ]),
    ),
  auditoria: (db) =>
    toCsv(
      ["Registro", "Data e hora", "Usuário", "Ação", "Entidade", "Detalhes", "Selo"],
      all<ReturnType<typeof listAudit>[number]>(db, "SELECT * FROM audit_log ORDER BY id").map((a) => [
        a.id, formatStamp(a.at), a.user_name, ACTION_LABEL[a.action], ENTITY_LABEL[a.entity], a.details, a.hash,
      ]),
    ),
};
