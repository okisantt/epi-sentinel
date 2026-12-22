"use client";

import { FileDown, PackagePlus, Pencil, Plus } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Dialog, Empty, Field, FormActions, FormError, PageHeader, SearchBox, Tabs, TD, TH } from "@/components/ui";
import { formatDay, formatMoney, normalize, parseMoney } from "@/lib/format";
import { CATEGORIES, FLAG_LABEL } from "@/lib/labels";
import type { Epi } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

export type EpiFilter = "todos" | "ca_vencido" | "ca_7" | "ca_30" | "estoque_baixo";

/** "Vence em 30 dias" inclui os que vencem em 7, como nos indicadores do dashboard. */
const matches = (epi: Epi, filter: EpiFilter) =>
  filter === "todos" || epi.flags.includes(filter) || (filter === "ca_30" && epi.flags.includes("ca_7"));

export function EpisView({ epis, canWrite, initialFilter }: { epis: Epi[]; canWrite: boolean; initialFilter: EpiFilter }) {
  const [filter, setFilter] = useState(initialFilter);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Epi | "new" | null>(null);
  const [moving, setMoving] = useState<Epi | null>(null);

  const visible = useMemo(() => {
    const term = normalize(search);
    return epis.filter((epi) => matches(epi, filter) && normalize(`${epi.name} ${epi.category} ${epi.ca_number}`).includes(term));
  }, [epis, filter, search]);

  const count = (value: EpiFilter) => epis.filter((epi) => matches(epi, value)).length;

  return (
    <>
      <PageHeader title="EPIs" description="Cadastro, validade do CA e estoque">
        <a href="/api/reports/epis" download className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-wash"><FileDown size={16} /> Exportar CSV</a>
        {canWrite && <Button onClick={() => setEditing("new")}><Plus size={17} /> Novo EPI</Button>}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox label="Buscar por nome, categoria ou CA" value={search} onChange={setSearch} />
        <Tabs
          label="Filtrar EPIs"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "todos", label: "Todos", count: count("todos") },
            { value: "ca_vencido", label: "CA vencido", count: count("ca_vencido") },
            { value: "ca_7", label: "7 dias", count: count("ca_7") },
            { value: "ca_30", label: "30 dias", count: count("ca_30") },
            { value: "estoque_baixo", label: "Estoque baixo", count: count("estoque_baixo") },
          ]}
        />
      </div>

      <Card className="overflow-x-auto">
        {visible.length === 0 ? (
          <Empty title="Nenhum EPI aqui">{epis.length ? "Mude a busca ou o filtro." : "Cadastre o primeiro EPI para começar."}</Empty>
        ) : (
          <table className="w-full min-w-[44rem]">
            <thead className="border-b border-line">
              <tr>
                <th className={TH}>EPI</th>
                <th className={TH}>CA</th>
                <th className={`${TH} text-right!`}>Estoque</th>
                <th className={`${TH} text-right!`}>Em uso</th>
                <th className={`${TH} text-right!`}>Custo</th>
                {canWrite && <th className={TH}><span className="sr-only">Ações</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((epi) => (
                <tr key={epi.id} className={epi.active ? "" : "opacity-55"}>
                  <td className={TD}>
                    <span className="font-semibold">{epi.name}</span>
                    <span className="block text-xs text-muted">{epi.category}{epi.active ? "" : ", inativo"}</span>
                  </td>
                  <td className={TD}>
                    <span className="tabular-nums">{epi.ca_number}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                      até {formatDay(epi.ca_expires_on)}
                      {epi.flags.filter((flag) => flag !== "estoque_baixo").map((flag) => <Badge key={flag} tone={flag === "ca_30" ? "warn" : "danger"}>{FLAG_LABEL[flag]}</Badge>)}
                    </span>
                  </td>
                  <td className={`${TD} text-right tabular-nums`}>
                    <span className="font-semibold">{epi.stock}</span>
                    <span className="block text-xs text-muted">mín. {epi.min_stock}</span>
                    {epi.flags.includes("estoque_baixo") && <Badge tone="warn">{FLAG_LABEL.estoque_baixo}</Badge>}
                  </td>
                  <td className={`${TD} text-right tabular-nums`}>{epi.in_use}</td>
                  <td className={`${TD} text-right tabular-nums`}>{formatMoney(epi.unit_cost_cents)}</td>
                  {canWrite && (
                    <td className={`${TD} whitespace-nowrap text-right`}>
                      <Button tone="ghost" size="icon" aria-label={`Movimentar estoque de ${epi.name}`} title="Movimentar estoque" onClick={() => setMoving(epi)}><PackagePlus size={17} /></Button>
                      <Button tone="ghost" size="icon" aria-label={`Editar ${epi.name}`} title="Editar" onClick={() => setEditing(epi)}><Pencil size={16} /></Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {editing && <EpiDialog epi={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {moving && <StockDialog epi={moving} onClose={() => setMoving(null)} />}
    </>
  );
}

function EpiDialog({ epi, onClose }: { epi: Epi | null; onClose: () => void }) {
  const form = useSubmit();
  const toast = useToast();
  const [costError, setCostError] = useState<string>();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "");
    const cost = parseMoney(text("cost"));
    setCostError(cost === null ? "Informe o custo, por exemplo 45,90." : undefined);
    if (cost === null) return;

    const body = {
      name: text("name"), category: text("category"), ca_number: text("ca_number"), ca_expires_on: text("ca_expires_on"), unit_cost_cents: cost,
      min_stock: Number(text("min_stock")), lifespan_days: Number(text("lifespan_days")),
      ...(epi ? { active: data.get("active") === "on" } : { stock: Number(text("stock")) }),
    };
    if (await form.submit(epi ? `/api/epis/${epi.id}` : "/api/epis", body, epi ? "PUT" : "POST")) {
      toast(epi ? "EPI atualizado" : "EPI cadastrado");
      onClose();
    }
  }

  const general = form.errorOutside(["name", "category", "ca_number", "ca_expires_on", "unit_cost_cents", "min_stock", "lifespan_days", "stock"]);
  return (
    <Dialog title={epi ? "Editar EPI" : "Novo EPI"} onClose={onClose} wide>
      <form onSubmit={onSubmit} onChange={form.clearError} className="space-y-4" noValidate>
        {general && <FormError message={general} />}
        <Field label="Nome" error={form.errorOf("name")}>{(p) => <input {...p} name="name" defaultValue={epi?.name} placeholder="Luva de vaqueta" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Categoria" error={form.errorOf("category")}>
            {(p) => <select {...p} name="category" defaultValue={epi?.category ?? CATEGORIES[0]}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>}
          </Field>
          <Field label="Custo unitário (R$)" error={costError ?? form.errorOf("unit_cost_cents")}>
            {(p) => <input {...p} name="cost" inputMode="decimal" placeholder="45,90" defaultValue={epi ? (epi.unit_cost_cents / 100).toFixed(2).replace(".", ",") : ""} />}
          </Field>
          <Field label="Número do CA" error={form.errorOf("ca_number")}>{(p) => <input {...p} name="ca_number" inputMode="numeric" defaultValue={epi?.ca_number} />}</Field>
          <Field label="Validade do CA" error={form.errorOf("ca_expires_on")}>{(p) => <input {...p} type="date" name="ca_expires_on" defaultValue={epi?.ca_expires_on} />}</Field>
          {!epi && <Field label="Estoque inicial" error={form.errorOf("stock")}>{(p) => <input {...p} type="number" min={0} name="stock" defaultValue={0} />}</Field>}
          <Field label="Estoque mínimo" hint="Avisa quando chegar neste número." error={form.errorOf("min_stock")}>{(p) => <input {...p} type="number" min={0} name="min_stock" defaultValue={epi?.min_stock ?? 5} />}</Field>
          <Field label="Vida útil em dias" hint="Define a data de troca de cada entrega." error={form.errorOf("lifespan_days")}>{(p) => <input {...p} type="number" min={1} name="lifespan_days" defaultValue={epi?.lifespan_days ?? 180} />}</Field>
        </div>
        {epi && <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="active" defaultChecked={Boolean(epi.active)} className="size-4 accent-brand" /> Ativo, disponível para entrega</label>}
        <FormActions pending={form.pending} label={epi ? "Salvar" : "Cadastrar EPI"} onCancel={onClose} />
      </form>
    </Dialog>
  );
}

function StockDialog({ epi, onClose }: { epi: Epi; onClose: () => void }) {
  const form = useSubmit();
  const toast = useToast();
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [amount, setAmount] = useState(10);
  const next = epi.stock + (direction === "in" ? amount : -amount);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "");
    if (await form.submit(`/api/epis/${epi.id}/stock`, { change: direction === "in" ? amount : -amount, reason })) {
      toast("Estoque atualizado");
      onClose();
    }
  }

  return (
    <Dialog title={`Estoque de ${epi.name}`} onClose={onClose}>
      <form onSubmit={onSubmit} onChange={form.clearError} className="space-y-4" noValidate>
        {form.errorOutside(["change", "reason"]) && <FormError message={form.errorOutside(["change", "reason"])!} />}
        <Tabs label="Tipo de movimento" value={direction} onChange={setDirection} options={[{ value: "in", label: "Entrada" }, { value: "out", label: "Saída ou ajuste" }]} />
        <Field label="Quantidade" error={form.errorOf("change")} hint={`De ${epi.stock} para ${next}.`}>
          {(p) => <input {...p} type="number" min={1} value={amount} onChange={(event) => setAmount(Number(event.target.value))} />}
        </Field>
        <Field label="Motivo" error={form.errorOf("reason")} hint="Fica registrado na auditoria.">{(p) => <input {...p} name="reason" placeholder="Compra de reposição" />}</Field>
        <FormActions pending={form.pending} label="Registrar movimento" onCancel={onClose} />
      </form>
    </Dialog>
  );
}
