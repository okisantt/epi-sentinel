"use client";

import { Check, Plus, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Dialog, Empty, Field, FormActions, FormError, PageHeader, Tabs } from "@/components/ui";
import { formatDay, plural } from "@/lib/format";
import type { Inspection, InspectionItem } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

type Filter = "todas" | "abertas";

export function InspectionsView({ inspections, today, canWrite }: { inspections: Inspection[]; today: string; canWrite: boolean }) {
  const [filter, setFilter] = useState<Filter>("todas");
  const [creating, setCreating] = useState(false);
  const [resolving, setResolving] = useState<InspectionItem | null>(null);
  const withOpen = inspections.filter((inspection) => inspection.open > 0);
  const visible = filter === "abertas" ? withOpen : inspections;

  return (
    <>
      <PageHeader title="Inspeções" description="Verificações em campo e não conformidades">
        {canWrite && <Button onClick={() => setCreating(true)}><Plus size={17} /> Nova inspeção</Button>}
      </PageHeader>
      <div className="mb-4">
        <Tabs label="Filtrar inspeções" value={filter} onChange={setFilter} options={[{ value: "todas", label: "Todas", count: inspections.length }, { value: "abertas", label: "Com pendência", count: withOpen.length }]} />
      </div>

      {visible.length === 0 && <Card><Empty title={inspections.length ? "Nenhuma pendência" : "Nenhuma inspeção ainda"}>{inspections.length ? "Todas as não conformidades foram corrigidas." : "Registre a primeira verificação em campo."}</Empty></Card>}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {visible.map((inspection) => (
          <Card key={inspection.id} className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-bold">{inspection.title}</h2>
                <p className="text-sm text-muted">{inspection.location}, {formatDay(inspection.inspected_on)}, por {inspection.inspector}</p>
              </div>
              <Badge tone={inspection.open ? "danger" : "good"}>{inspection.open ? plural(inspection.open, "pendência", "pendências") : "Em dia"}</Badge>
            </div>
            <ul className="mt-4 space-y-2.5">
              {inspection.items.map((item) => {
                const open = !item.conform && !item.resolved_on;
                return (
                  <li key={item.id} className="flex items-start gap-3 text-sm">
                    <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${open ? "bg-danger-soft text-danger" : "bg-good-soft text-good"}`}>
                      {open ? <X size={13} strokeWidth={3} aria-label="Não conforme" /> : <Check size={13} strokeWidth={3} aria-label="Conforme" />}
                    </span>
                    <span className="flex-1">
                      {item.description}
                      {item.resolved_on && <span className="block text-xs text-muted">Corrigido em {formatDay(item.resolved_on)}. {item.correction}</span>}
                    </span>
                    {open && canWrite && <Button tone="outline" size="sm" onClick={() => setResolving(item)}>Corrigir</Button>}
                  </li>
                );
              })}
            </ul>
            {inspection.notes && <p className="mt-4 border-t border-line pt-3 text-sm text-muted">{inspection.notes}</p>}
          </Card>
        ))}
      </div>

      {creating && <InspectionDialog today={today} onClose={() => setCreating(false)} />}
      {resolving && <ResolveDialog item={resolving} onClose={() => setResolving(null)} />}
    </>
  );
}

type Draft = { key: number; description: string; conform: boolean };

function InspectionDialog({ today, onClose }: { today: string; onClose: () => void }) {
  const form = useSubmit();
  const toast = useToast();
  const [items, setItems] = useState<Draft[]>([{ key: 1, description: "", conform: true }]);
  const change = (key: number, patch: Partial<Draft>) => setItems(items.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "");
    const body = { title: text("title"), location: text("location"), inspected_on: text("inspected_on"), notes: text("notes"), items: items.map(({ description, conform }) => ({ description, conform })) };
    if (await form.submit("/api/inspections", body)) {
      toast("Inspeção registrada");
      onClose();
    }
  }

  const fields = ["title", "location", "inspected_on"];
  return (
    <Dialog title="Nova inspeção" onClose={onClose} wide>
      <form onSubmit={onSubmit} onChange={form.clearError} className="space-y-4" noValidate>
        {form.errorOutside(fields) && <FormError message={form.errorOutside(fields)!} />}
        <Field label="Título" error={form.errorOf("title")}>{(p) => <input {...p} name="title" placeholder="Ronda semanal de EPI" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Local" error={form.errorOf("location")}>{(p) => <input {...p} name="location" />}</Field>
          <Field label="Data" error={form.errorOf("inspected_on")}>{(p) => <input {...p} type="date" name="inspected_on" max={today} defaultValue={today} />}</Field>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Itens verificados</legend>
          <div className="space-y-2">
            {items.map((item, index) => (
              <div key={item.key} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <input
                  aria-label={`Item ${index + 1}`}
                  value={item.description}
                  onChange={(event) => change(item.key, { description: event.target.value })}
                  placeholder="O que foi verificado"
                  className="min-h-10 w-full rounded-lg border border-line px-3 text-sm focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15"
                />
                <Tabs label={`Resultado do item ${index + 1}`} value={item.conform ? "sim" : "nao"} onChange={(value) => change(item.key, { conform: value === "sim" })} options={[{ value: "sim", label: "Conforme" }, { value: "nao", label: "Não" }]} />
                <Button tone="ghost" size="icon" aria-label={`Remover item ${index + 1}`} disabled={items.length === 1} onClick={() => setItems(items.filter((other) => other.key !== item.key))}><Trash2 size={16} /></Button>
              </div>
            ))}
          </div>
          <Button tone="ghost" size="icon" className="mt-2" onClick={() => setItems([...items, { key: Math.max(...items.map((item) => item.key)) + 1, description: "", conform: true }])}><Plus size={16} /> Adicionar item</Button>
        </fieldset>
        <Field label="Observações (opcional)">{(p) => <textarea {...p} name="notes" rows={2} />}</Field>
        <FormActions pending={form.pending} label="Registrar inspeção" onCancel={onClose} />
      </form>
    </Dialog>
  );
}

function ResolveDialog({ item, onClose }: { item: InspectionItem; onClose: () => void }) {
  const form = useSubmit();
  const toast = useToast();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const correction = String(new FormData(event.currentTarget).get("correction") ?? "");
    if (await form.submit(`/api/inspections/items/${item.id}`, { correction })) {
      toast("Não conformidade corrigida");
      onClose();
    }
  }
  return (
    <Dialog title="Corrigir não conformidade" onClose={onClose}>
      <form onSubmit={onSubmit} onChange={form.clearError} className="space-y-4" noValidate>
        <p className="text-sm text-muted">{item.description}</p>
        {form.errorOutside(["correction"]) && <FormError message={form.errorOutside(["correction"])!} />}
        <Field label="O que foi feito" error={form.errorOf("correction")}>{(p) => <textarea {...p} name="correction" rows={3} />}</Field>
        <FormActions pending={form.pending} label="Registrar correção" onCancel={onClose} />
      </form>
    </Dialog>
  );
}
