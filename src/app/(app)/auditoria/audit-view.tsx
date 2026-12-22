"use client";

import { FileDown, History, ShieldCheck, ShieldX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Badge, Button, Card, Empty, PageHeader, Tabs } from "@/components/ui";
import { formatDay, formatStamp } from "@/lib/format";
import { ACTION_LABEL, DETAIL_LABEL, ENTITY_LABEL } from "@/lib/labels";

type Row = { id: number; at: string; user_name: string; action: string; entity: string; details: string; hash: string };
type Check = { ok: boolean; total: number; brokenAt: number | null; head: string };

const link = (query: Record<string, string>) => {
  const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value));
  return `/auditoria${params.size ? `?${params}` : ""}`;
};

const readable = (value: unknown) =>
  value === true ? "sim" : value === false ? "não" : String(value).replace(/\d{4}-\d{2}-\d{2}/g, formatDay);

/** {"trocar_ate":"2026-01-02"} vira "trocar até: 02/01/2026". O registro gravado não muda, só a leitura. */
const describe = (details: string) =>
  Object.entries(JSON.parse(details) as Record<string, unknown>)
    .map(([key, value]) => `${DETAIL_LABEL[key] ?? key.replaceAll("_", " ")}: ${readable(value)}`)
    .join(" | ");

export function AuditView({ rows, more, entity, search, paged }: { rows: Row[]; more: boolean; entity: string; search: string; paged: boolean }) {
  const router = useRouter();
  const [check, setCheck] = useState<Check | null>(null);
  const [checking, setChecking] = useState(false);

  async function verify() {
    setChecking(true);
    const response = await fetch("/api/audit/verify");
    if (response.ok) setCheck(await response.json());
    setChecking(false);
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(link({ entidade: entity, busca: String(new FormData(event.currentTarget).get("busca") ?? "").trim() }));
  }

  return (
    <>
      <PageHeader title="Trilha de auditoria" description="Histórico selado de todas as ações do sistema">
        <a href="/api/reports/auditoria" download className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-wash"><FileDown size={16} /> Exportar CSV</a>
        <Button onClick={verify} disabled={checking}><ShieldCheck size={17} /> {checking ? "Verificando…" : "Verificar integridade"}</Button>
      </PageHeader>

      {check && (
        <div role="status" className={`mb-4 flex items-start gap-3 rounded-xl border p-4 text-sm ${check.ok ? "border-good/25 bg-good-soft" : "border-danger/30 bg-danger-soft"}`}>
          {check.ok ? <ShieldCheck size={20} className="shrink-0 text-good" /> : <ShieldX size={20} className="shrink-0 text-danger" />}
          <div className="min-w-0">
            <p className="font-semibold">{check.ok ? `Trilha íntegra: ${check.total} registros conferidos` : `Trilha alterada a partir do registro ${check.brokenAt}`}</p>
            <p className="break-all text-muted">{check.ok ? `Último selo: ${check.head}` : "O selo deste registro não bate com o conteúdo. Compare com um backup anterior."}</p>
          </div>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form onSubmit={onSearch} className="w-full sm:w-auto">
          <input type="search" name="busca" defaultValue={search} aria-label="Buscar na trilha" placeholder="Buscar e apertar Enter" className="min-h-10 w-full rounded-lg border border-line bg-white px-3 text-sm focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15 sm:w-72" />
        </form>
        <Tabs label="Filtrar por tipo" value={entity} onChange={(value) => router.push(link({ entidade: value, busca: search }))} options={[{ value: "", label: "Tudo" }, ...Object.entries(ENTITY_LABEL).map(([value, label]) => ({ value, label }))]} />
      </div>

      <Card>
        {rows.length === 0 ? <Empty title="Nenhum registro">Mude a busca ou o filtro.</Empty> : (
          <ol className="divide-y divide-line">
            {rows.map((row) => (
              <li key={row.id} className="flex gap-4 px-6 py-4">
                <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><History size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <strong className="text-[15px]">{row.user_name}</strong>
                    <Badge tone={row.action === "login" ? "outline" : row.action === "devolucao" || row.action === "atualizacao" ? "neutral" : "brand"}>{ACTION_LABEL[row.action] ?? row.action}</Badge>
                    {ENTITY_LABEL[row.entity] !== ACTION_LABEL[row.action] && <Badge tone="outline">{ENTITY_LABEL[row.entity] ?? row.entity}</Badge>}
                  </p>
                  <p className="mt-1 break-words text-sm text-muted">{describe(row.details)}</p>
                  <p className="mt-1 text-xs text-muted">{formatStamp(row.at)}, registro {row.id}, selo <span title={row.hash} className="font-mono">{row.hash.slice(0, 12)}</span></p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
      <div className="mt-4 flex justify-between text-sm font-semibold">
        {paged ? <Link href={link({ entidade: entity, busca: search })} className="text-brand-dark hover:underline">Voltar aos mais recentes</Link> : <span />}
        {more && <Link href={link({ entidade: entity, busca: search, antes: String(rows.at(-1)!.id) })} className="text-brand-dark hover:underline">Ver registros anteriores</Link>}
      </div>
    </>
  );
}
