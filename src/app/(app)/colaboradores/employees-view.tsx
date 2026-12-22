"use client";

import { FileText, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Dialog, Empty, Field, FormActions, FormError, PageHeader, SearchBox, TD, TH } from "@/components/ui";
import { normalize, plural } from "@/lib/format";
import type { Employee } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

export function EmployeesView({ employees, canWrite }: { employees: Employee[]; canWrite: boolean }) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Employee | "new" | null>(null);
  const visible = useMemo(() => {
    const term = normalize(search);
    return employees.filter((e) => normalize(`${e.name} ${e.registration} ${e.department} ${e.job_title} ${e.cost_center}`).includes(term));
  }, [employees, search]);

  return (
    <>
      <PageHeader title="Colaboradores" description="Cadastro e ficha de EPI de cada pessoa">
        {canWrite && <Button onClick={() => setEditing("new")}><Plus size={17} /> Novo colaborador</Button>}
      </PageHeader>
      <div className="mb-4"><SearchBox label="Buscar por nome, matrícula ou setor" value={search} onChange={setSearch} /></div>

      <Card className="overflow-x-auto">
        {visible.length === 0 ? (
          <Empty title="Ninguém encontrado">{employees.length ? "Mude a busca." : "Cadastre a primeira pessoa para registrar entregas."}</Empty>
        ) : (
          <table className="w-full min-w-[44rem]">
            <thead className="border-b border-line">
              <tr><th className={TH}>Nome</th><th className={TH}>Setor</th><th className={TH}>Centro de custo</th><th className={TH}>EPIs</th><th className={TH}><span className="sr-only">Ações</span></th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((e) => (
                <tr key={e.id} className={e.active ? "" : "opacity-55"}>
                  <td className={TD}><span className="font-semibold">{e.name}</span><span className="block text-xs text-muted">{e.registration}, {e.job_title}{e.active ? "" : ", inativo"}</span></td>
                  <td className={TD}>{e.department}</td>
                  <td className={`${TD} tabular-nums`}>{e.cost_center}</td>
                  <td className={TD}>
                    <span className="flex flex-wrap gap-1.5">
                      <Badge>{plural(e.open_deliveries, "em uso", "em uso")}</Badge>
                      {e.overdue > 0 && <Badge tone="danger">{e.overdue} para trocar</Badge>}
                    </span>
                  </td>
                  <td className={`${TD} whitespace-nowrap text-right`}>
                    <Link href={`/colaboradores/${e.id}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-semibold text-muted hover:bg-wash hover:text-ink"><FileText size={16} /> Ficha de EPI</Link>
                    {canWrite && <Button tone="ghost" size="icon" aria-label={`Editar ${e.name}`} onClick={() => setEditing(e)}><Pencil size={16} /></Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {editing && <EmployeeDialog employee={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function EmployeeDialog({ employee, onClose }: { employee: Employee | null; onClose: () => void }) {
  const form = useSubmit();
  const toast = useToast();
  const fields = ["name", "registration", "job_title", "department", "cost_center"];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = { ...Object.fromEntries(fields.map((name) => [name, String(data.get(name) ?? "")])), ...(employee ? { active: data.get("active") === "on" } : {}) };
    if (await form.submit(employee ? `/api/employees/${employee.id}` : "/api/employees", body, employee ? "PUT" : "POST")) {
      toast(employee ? "Colaborador atualizado" : "Colaborador cadastrado");
      onClose();
    }
  }

  return (
    <Dialog title={employee ? "Editar colaborador" : "Novo colaborador"} onClose={onClose}>
      <form onSubmit={onSubmit} onChange={form.clearError} className="space-y-4" noValidate>
        {form.errorOutside(fields) && <FormError message={form.errorOutside(fields)!} />}
        <Field label="Nome completo" error={form.errorOf("name")}>{(p) => <input {...p} name="name" defaultValue={employee?.name} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Matrícula" error={form.errorOf("registration")}>{(p) => <input {...p} name="registration" defaultValue={employee?.registration} />}</Field>
          <Field label="Função" error={form.errorOf("job_title")}>{(p) => <input {...p} name="job_title" defaultValue={employee?.job_title} />}</Field>
          <Field label="Setor" error={form.errorOf("department")}>{(p) => <input {...p} name="department" defaultValue={employee?.department} />}</Field>
          <Field label="Centro de custo" error={form.errorOf("cost_center")}>{(p) => <input {...p} name="cost_center" placeholder="PROD001" defaultValue={employee?.cost_center} />}</Field>
        </div>
        {employee && <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="active" defaultChecked={Boolean(employee.active)} className="size-4 accent-brand" /> Ativo na empresa</label>}
        <FormActions pending={form.pending} label={employee ? "Salvar" : "Cadastrar colaborador"} onCancel={onClose} />
      </form>
    </Dialog>
  );
}
