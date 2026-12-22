"use client";

import { Shield } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, FormError } from "@/components/ui";
import { useSubmit } from "@/lib/use-submit";

type Props = { firstUse: boolean; demo: { email: string; password: string } | null };

export function LoginCard({ firstUse, demo }: Props) {
  const router = useRouter();
  const form = useSubmit();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function enter(credentials: { email: string; password: string }) {
    if (await form.submit("/api/auth/login", credentials)) router.replace("/dashboard");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (creating && !(await form.submit("/api/auth/setup", { name, email, password }))) return;
    await enter({ email, password });
  }

  async function startDemo() {
    if (demo && (await form.submit("/api/auth/demo"))) {
      setEmail(demo.email);
      setPassword(demo.password);
    }
  }

  const general = form.errorOutside(["name", "email", "password"]);

  return (
    <main className="grid min-h-dvh place-items-center bg-[linear-gradient(160deg,#f3f7ff,#fff_45%,#f1f5ff)] px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-brand text-white shadow-lg shadow-brand/25"><Shield size={32} /></span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">EPI Sentinel</h1>
          <p className="mt-1 text-muted">Gestão inteligente de EPIs</p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_20px_45px_-18px_rgb(15_23_42/0.28)]">
          <h2 className="text-lg font-bold">{creating ? "Criar administrador" : "Entrar"}</h2>
          <p className="mt-1 text-sm text-muted">
            {creating ? "Este será o primeiro acesso do sistema." : "Use o seu e-mail e a sua senha."}
          </p>

          <form onSubmit={onSubmit} onChange={form.clearError} className="mt-6 space-y-4" noValidate>
            {general && <FormError message={general} />}
            {creating && (
              <Field label="Nome" error={form.errorOf("name")}>
                {(props) => <input {...props} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />}
              </Field>
            )}
            <Field label="E-mail" error={form.errorOf("email")}>
              {(props) => <input {...props} type="email" autoComplete="username" placeholder="seu@email.com" value={email} onChange={(event) => setEmail(event.target.value)} />}
            </Field>
            <Field label="Senha" error={form.errorOf("password")} hint={creating ? "Pelo menos 10 caracteres." : undefined}>
              {(props) => <input {...props} type="password" autoComplete={creating ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} />}
            </Field>
            <Button type="submit" disabled={form.pending} className="w-full">
              {form.pending ? "Aguarde…" : creating ? "Criar e entrar" : "Entrar"}
            </Button>
          </form>

          {firstUse && (
            <div className="mt-5 border-t border-line pt-5 text-center">
              <p className="mb-3 text-sm text-muted">Primeiro acesso?</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button tone="outline" onClick={() => setCreating(!creating)}>{creating ? "Já tenho acesso" : "Criar administrador"}</Button>
                {demo && !creating && <Button tone="outline" disabled={form.pending} onClick={startDemo}>Criar dados de demonstração</Button>}
              </div>
            </div>
          )}
          {demo && !firstUse && (
            <p className="mt-5 border-t border-line pt-4 text-center text-xs text-muted">
              Demonstração: {demo.email} e senha {demo.password}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
