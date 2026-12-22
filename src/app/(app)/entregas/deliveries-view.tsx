"use client";

import { FileDown, Plus, Undo2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Dialog, Empty, Field, FormActions, FormError, PageHeader, SearchBox, Tabs, TD, TH } from "@/components/ui";
import { formatDay, normalize } from "@/lib/format";
import { CONDITION_LABEL, STATUS_LABEL } from "@/lib/labels";
import type { Delivery, Employee, Epi } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

export type DeliveryFilter = "ativas" | "trocar" | "devolvida" | "todas";

const matches = (delivery: Delivery, filter: DeliveryFilter) =>
  filter === "todas" || (filter === "ativas" ? delivery.status !== "devolvida" : delivery.status === filter);

const TONE = { em_uso: "good", trocar: "danger", devolvida: "neutral" } as const;

type Props = { deliveries: Delivery[]; epis: Epi[]; employees: Employee[]; today: string; canWrite: boolean; initialFilter: DeliveryFilter };

export function DeliveriesView({ deliveries, epis, employees, today, canWrite, initialFilter }: Props) {
  const [filter, setFilter] = useState(initialFilter);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [returning, setReturning] = useState<Delivery | null>(null);

  const visible = useMemo(() => {
    const term = normalize(search);
    return deliveries.filter((d) => matches(d, filter) && normalize(`${d.employee_name} ${d.registration} ${d.epi_name} ${d.department}`).includes(term));
  }, [deliveries, filter, search]);
  const count = (value: DeliveryFilter) => deliveries.filter((d) => matches(d, value)).length;

  return (
    <>
      <PageHeader title="Entregas" description="Quem recebeu, quando trocar e o que voltou">
        <a href="/api/reports/entregas" download className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-wash"><FileDown size={16} /> Exportar CSV</a>
        {canWrite && <Button onClick={() => setCreating(true)}><Plus size={17} /> Nova entrega</Button>}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox label="Buscar colaborador ou EPI" value={search} onChange={setSearch} />
        <Tabs
          label="Filtrar entregas"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "ativas", label: "Em uso", count: count("ativas") },
            { value: "trocar", label: "Passou da troca", count: count("trocar") },
            { value: "devolvida", label: "Devolvidas", count: count("devolvida") },
            { value: "todas", label: "Todas", count: count("todas") },
          ]}
        />
      </div>

      <Card className="overflow-x-auto">
        {visible.length === 0 ? (
          <Empty title="Nenhuma entrega aqui">{deliveries.length ? "Mude a busca ou o filtro." : "Registre a primeira entrega de EPI."}</Empty>
        ) : (
          <table className="w-full min-w-[46rem]">
            <thead className="border-b border-line">
              <tr>
                <th className={TH}>Colaborador</th><th className={TH}>EPI</th><th className={`${TH} text-right!`}>Qtd.</th>
                <th className={TH}>Entrega</th><th className={TH}>Trocar até</th><th className={TH}>Situação</th>
                {canWrite && <th className={TH}><span className="sr-only">Ações</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((d) => (
                <tr key={d.id}>
                  <td className={TD}>
                    <Link href={`/colaboradores/${d.employee_id}`} className="font-semibold hover:text-brand-dark hover:underline">{d.employee_name}</Link>
                    <span className="block text-xs text-muted">{d.registration}, {d.department}</span>
                  </td>
                  <td className={TD}>{d.epi_name}<span className="block text-xs text-muted">CA {d.ca_number}</span></td>
                  <td className={`${TD} text-right tabular-nums`}>{d.quantity}{d.returned_quantity > 0 && <span className="block text-xs text-muted">{d.returned_quantity} devolv.</span>}</td>
                  <td className={`${TD} tabular-nums`}>{formatDay(d.delivered_on)}</td>
                  <td className={`${TD} tabular-nums`}>{formatDay(d.replace_by)}</td>
                  <td className={TD}><Badge tone={TONE[d.status]}>{STATUS_LABEL[d.status]}</Badge></td>
                  {canWrite && (
                    <td className={`${TD} text-right`}>
                      {d.status !== "devolvida" && <Button tone="ghost" size="icon" onClick={() => setReturning(d)} aria-label={`Registrar devolução de ${d.epi_name}, ${d.employee_name}`}><Undo2 size={16} /> Devolver</Button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {creating && <DeliveryDialog epis={epis} employees={employees} today={today} onClose={() => setCreating(false)} />}
      {returning && <ReturnDialog delivery={returning} onClose={() => setReturning(null)} />}
    </>
  );
}

function DeliveryDialog({ epis, employees, today, onClose }: { epis: Epi[]; employees: Employee[]; today: string; onClose: () => void }) {
  const form = useSubmit();
  const toast = useToast();
  const [epiId, setEpiId] = useState(0);
  const epi = epis.find((item) => item.id === epiId);
  const expired = epi?.flags.includes("ca_vencido");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      employee_id: Number(data.get("employee_id")), epi_id: epiId, quantity: Number(data.get("quantity")),
      delivered_on: String(data.get("delivered_on")), notes: String(data.get("notes") ?? ""),
    };
    if (await form.submit("/api/deliveries", body)) {
      toast("Entrega registrada");
      onClose();
    }
  }

  const fields = ["employee_id", "epi_id", "quantity", "delivered_on"];
  const hint = epi && (expired
    ? undefined
    : `${epi.stock} em estoque. CA ${epi.ca_number} válido até ${formatDay(epi.ca_expires_on)}. Troca em ${epi.lifespan_days} dias.`);
  return (
    <Dialog title="Nova entrega" onClose={onClose}>
      <form onSubmit={onSubmit} onChange={form.clearError} className="space-y-4" noValidate>
        {form.errorOutside(fields) && <FormError message={form.errorOutside(fields)!} />}
        <Field label="Colaborador" error={form.errorOf("employee_id")}>
          {(p) => (
            <select {...p} name="employee_id" defaultValue="">
              <option value="" disabled>Escolha quem vai receber</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.registration})</option>)}
            </select>
          )}
        </Field>
        <Field label="EPI" hint={hint} error={form.errorOf("epi_id") ?? (expired ? `O CA ${epi!.ca_number} venceu em ${formatDay(epi!.ca_expires_on)}. Atualize o cadastro para poder entregar.` : undefined)}>
          {(p) => (
            <select {...p} value={epiId} onChange={(event) => setEpiId(Number(event.target.value))}>
              <option value={0} disabled>Escolha o EPI</option>
              {epis.map((e) => <option key={e.id} value={e.id}>{e.name}{e.flags.includes("ca_vencido") ? " (CA vencido)" : ""}</option>)}
            </select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Quantidade" error={form.errorOf("quantity")}>{(p) => <input {...p} type="number" name="quantity" min={1} max={epi?.stock} defaultValue={1} />}</Field>
          <Field label="Data" error={form.errorOf("delivered_on")}>{(p) => <input {...p} type="date" name="delivered_on" max={today} defaultValue={today} />}</Field>
        </div>
        <Field label="Observações (opcional)">{(p) => <input {...p} name="notes" />}</Field>
        <FormActions pending={form.pending} label="Registrar entrega" onCancel={onClose} />
      </form>
    </Dialog>
  );
}

function ReturnDialog({ delivery, onClose }: { delivery: Delivery; onClose: () => void }) {
  const form = useSubmit();
  const toast = useToast();
  const open = delivery.quantity - delivery.returned_quantity;
  const [condition, setCondition] = useState<keyof typeof CONDITION_LABEL>("bom");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (await form.submit(`/api/deliveries/${delivery.id}/return`, { quantity: Number(data.get("quantity")), condition, notes: String(data.get("notes") ?? "") })) {
      toast("Devolução registrada");
      onClose();
    }
  }

  return (
    <Dialog title="Registrar devolução" onClose={onClose}>
      <form onSubmit={onSubmit} onChange={form.clearError} className="space-y-4" noValidate>
        <p className="text-sm text-muted">{delivery.employee_name} está com {open} de {delivery.epi_name}.</p>
        {form.errorOutside(["quantity"]) && <FormError message={form.errorOutside(["quantity"])!} />}
        <Field label="Quantidade" error={form.errorOf("quantity")}>{(p) => <input {...p} type="number" name="quantity" min={1} max={open} defaultValue={open} />}</Field>
        <div>
          <p className="mb-1.5 text-sm font-semibold">Estado do EPI</p>
          <Tabs label="Estado do EPI" value={condition} onChange={setCondition} options={(Object.keys(CONDITION_LABEL) as (keyof typeof CONDITION_LABEL)[]).map((value) => ({ value, label: CONDITION_LABEL[value] }))} />
          <p className="mt-1.5 text-xs text-muted">{condition === "bom" ? "Volta para o estoque." : "Não volta para o estoque."}</p>
        </div>
        <Field label="Observações (opcional)">{(p) => <input {...p} name="notes" />}</Field>
        <FormActions pending={form.pending} label="Registrar devolução" onCancel={onClose} />
      </form>
    </Dialog>
  );
}
