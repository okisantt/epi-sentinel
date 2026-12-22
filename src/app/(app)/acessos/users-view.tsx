"use client";

import { Pencil, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Dialog, Field, FormActions, FormError, PageHeader, TD, TH } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/labels";
import { useSubmit } from "@/lib/use-submit";

type User = { id: number; name: string; email: string; role: keyof typeof ROLE_LABEL; active: number };

export function UsersView({ users, me }: { users: User[]; me: number }) {
  const [editing, setEditing] = useState<User | "new" | null>(null);
  return (
    <>
      <PageHeader title="Acessos" description="Quem entra no sistema e o que pode fazer">
        <Button onClick={() => setEditing("new")}><Plus size={17} /> Novo acesso</Button>
      </PageHeader>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[36rem]">
          <thead className="border-b border-line"><tr><th className={TH}>Nome</th><th className={TH}>Perfil</th><th className={TH}>Situação</th><th className={TH}><span className="sr-only">Ações</span></th></tr></thead>
          <tbody className="divide-y divide-line">
            {users.map((user) => (
              <tr key={user.id}>
                <td className={TD}><span className="font-semibold">{user.name}</span>{user.id === me && <span className="text-muted"> (você)</span>}<span className="block text-xs text-muted">{user.email}</span></td>
                <td className={TD}>{ROLE_LABEL[user.role]}</td>
                <td className={TD}><Badge tone={user.active ? "good" : "neutral"}>{user.active ? "Ativo" : "Bloqueado"}</Badge></td>
                <td className={`${TD} text-right`}><Button tone="ghost" size="icon" aria-label={`Editar ${user.name}`} onClick={() => setEditing(user)}><Pencil size={16} /></Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {editing && <UserDialog user={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function UserDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
  const form = useSubmit();
  const toast = useToast();
  const fields = ["name", "email", "password", "role"];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "");
    const password = text("password");
    const body = user
      ? { name: text("name"), role: text("role"), active: data.get("active") === "on", ...(password ? { password } : {}) }
      : { name: text("name"), email: text("email"), role: text("role"), password };
    if (await form.submit(user ? `/api/users/${user.id}` : "/api/users", body, user ? "PUT" : "POST")) {
      toast(user ? "Acesso atualizado" : "Acesso criado");
      onClose();
    }
  }

  return (
    <Dialog title={user ? "Editar acesso" : "Novo acesso"} onClose={onClose}>
      <form onSubmit={onSubmit} onChange={form.clearError} className="space-y-4" noValidate>
        {form.errorOutside(fields) && <FormError message={form.errorOutside(fields)!} />}
        <Field label="Nome" error={form.errorOf("name")}>{(p) => <input {...p} name="name" defaultValue={user?.name} />}</Field>
        {!user && <Field label="E-mail" error={form.errorOf("email")}>{(p) => <input {...p} type="email" name="email" autoComplete="off" />}</Field>}
        <Field label="Perfil" error={form.errorOf("role")}>
          {(p) => <select {...p} name="role" defaultValue={user?.role ?? "tecnico"}>{Object.entries(ROLE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}
        </Field>
        <Field label={user ? "Nova senha (opcional)" : "Senha"} hint={user ? "Trocar a senha encerra as sessões abertas." : "Pelo menos 10 caracteres."} error={form.errorOf("password")}>
          {(p) => <input {...p} type="password" name="password" autoComplete="new-password" />}
        </Field>
        {user && <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="active" defaultChecked={Boolean(user.active)} className="size-4 accent-brand" /> Pode entrar no sistema</label>}
        <FormActions pending={form.pending} label={user ? "Salvar" : "Criar acesso"} onCancel={onClose} />
      </form>
    </Dialog>
  );
}
