import "server-only";
import { formatDay, plural } from "@/lib/format";
import type { Attention, Dashboard } from "@/lib/types";
import { today } from "./clock";
import { all, one, type Db } from "./db";
import { listDeliveries } from "./deliveries";
import { listEpis } from "./epis";

export function getDashboard(db: Db): Dashboard {
  const epis = listEpis(db).filter((epi) => epi.active);
  const deliveries = listDeliveries(db);
  const day = today();
  const has = (flag: string) => epis.filter((epi) => epi.flags.includes(flag as never));
  const in7 = has("ca_7");
  const nonConformities = one<{ n: number }>(
    db,
    "SELECT COUNT(*) n FROM inspection_items WHERE conform = 0 AND resolved_on IS NULL",
  )!.n;

  const months = lastMonths(day, 6);
  const perMonth = new Map(
    all<{ month: string; quantity: number }>(
      db,
      "SELECT substr(delivered_on, 1, 7) AS month, SUM(quantity) AS quantity FROM deliveries GROUP BY 1",
    ).map((row) => [row.month, row.quantity]),
  );

  const attention: Attention[] = [
    ...has("ca_vencido").map((epi) => ({
      key: `ca-${epi.id}`, level: "critico" as const, title: epi.name,
      detail: `CA ${epi.ca_number} venceu em ${formatDay(epi.ca_expires_on)}. A entrega está bloqueada.`, href: "/epis?filtro=ca_vencido",
    })),
    ...deliveries.filter((delivery) => delivery.status === "trocar").map((delivery) => ({
      key: `troca-${delivery.id}`, level: "critico" as const, title: delivery.employee_name,
      detail: `${delivery.epi_name} passou da troca em ${formatDay(delivery.replace_by)}.`, href: "/entregas?filtro=trocar",
    })),
    ...has("estoque_baixo").map((epi) => ({
      key: `estoque-${epi.id}`, level: "alerta" as const, title: epi.name,
      detail: `${plural(epi.stock, "unidade", "unidades")} em estoque, mínimo de ${epi.min_stock}.`, href: "/epis?filtro=estoque_baixo",
    })),
    ...[...in7, ...has("ca_30")].map((epi) => ({
      key: `ca-${epi.id}`, level: "alerta" as const, title: epi.name,
      detail: `CA ${epi.ca_number} vence em ${formatDay(epi.ca_expires_on)}.`, href: "/epis?filtro=ca_30",
    })),
  ];

  return {
    totals: {
      epis: epis.length,
      lowStock: has("estoque_baixo").length,
      in7: in7.length,
      in30: in7.length + has("ca_30").length,
      activeDeliveries: deliveries.filter((delivery) => delivery.status !== "devolvida").length,
      nonConformities,
    },
    topEpis: all(
      db,
      `SELECT e.name, SUM(d.quantity) AS quantity FROM deliveries d JOIN epis e ON e.id = d.epi_id
        GROUP BY e.id ORDER BY quantity DESC, e.name LIMIT 5`,
    ),
    costByCenter: all(
      db,
      `SELECT p.cost_center, SUM(d.quantity * d.unit_cost_cents) AS cents FROM deliveries d JOIN employees p ON p.id = d.employee_id
        GROUP BY p.cost_center ORDER BY cents DESC LIMIT 5`,
    ),
    byMonth: months.map((month) => ({ month, quantity: perMonth.get(month) ?? 0 })),
    attention,
  };
}

function lastMonths(day: string, count: number) {
  const [year, month] = day.split("-").map(Number);
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(year, month - 1 - (count - 1 - index), 1)).toISOString().slice(0, 7),
  );
}
