import type { Metadata } from "next";
import { getDb } from "@/server/db";
import { listEpis } from "@/server/epis";
import { can } from "@/server/http";
import { requireUser } from "@/server/session";
import { EpisView, type EpiFilter } from "./epis-view";

export const metadata: Metadata = { title: "EPIs" };

const FILTERS: EpiFilter[] = ["todos", "ca_vencido", "ca_7", "ca_30", "estoque_baixo"];

export default async function EpisPage({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  const user = await requireUser();
  const { filtro } = await searchParams;
  const initial = FILTERS.find((value) => value === filtro) ?? "todos";
  return <EpisView key={initial} epis={listEpis(getDb())} canWrite={can(user.role, "write")} initialFilter={initial} />;
}
