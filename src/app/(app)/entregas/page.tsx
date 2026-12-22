import type { Metadata } from "next";
import { today } from "@/server/clock";
import { getDb } from "@/server/db";
import { listDeliveries } from "@/server/deliveries";
import { listEmployees } from "@/server/employees";
import { listEpis } from "@/server/epis";
import { can } from "@/server/http";
import { requireUser } from "@/server/session";
import { DeliveriesView, type DeliveryFilter } from "./deliveries-view";

export const metadata: Metadata = { title: "Entregas" };

const FILTERS: DeliveryFilter[] = ["ativas", "trocar", "devolvida", "todas"];

export default async function DeliveriesPage({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  const user = await requireUser();
  const { filtro } = await searchParams;
  const initial = FILTERS.find((value) => value === filtro) ?? "ativas";
  const db = getDb();
  return (
    <DeliveriesView
      key={initial}
      deliveries={listDeliveries(db)}
      epis={listEpis(db).filter((epi) => epi.active)}
      employees={listEmployees(db).filter((employee) => employee.active)}
      today={today()}
      canWrite={can(user.role, "write")}
      initialFilter={initial}
    />
  );
}
