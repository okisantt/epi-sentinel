import type { Metadata } from "next";
import { listAudit } from "@/server/audit";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";
import { AuditView } from "./audit-view";

export const metadata: Metadata = { title: "Auditoria" };

const PAGE = 40;
type Query = { entidade?: string; busca?: string; antes?: string };

export default async function AuditPage({ searchParams }: { searchParams: Promise<Query> }) {
  await requireUser();
  const { entidade, busca, antes } = await searchParams;
  const rows = listAudit(getDb(), { entity: entidade, search: busca, before: Number(antes) || undefined, limit: PAGE + 1 });
  return <AuditView rows={rows.slice(0, PAGE)} more={rows.length > PAGE} entity={entidade ?? ""} search={busca ?? ""} paged={Boolean(antes)} />;
}
