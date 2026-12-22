"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Failure = { message: string; field?: string };

/** Envia JSON, guarda o erro no campo certo e recarrega os dados da tela quando dá certo. */
export function useSubmit() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  async function submit(url: string, body: unknown = {}, method = "POST"): Promise<boolean> {
    setPending(true);
    setFailure(null);
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string; field?: string } | null;
        if (response.status === 401 && !url.startsWith("/api/auth")) router.replace("/login");
        setFailure({ message: data?.error ?? "Não foi possível salvar. Tente de novo.", field: data?.field });
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setFailure({ message: "Sem conexão com o servidor. Confira a rede e tente de novo." });
      return false;
    } finally {
      setPending(false);
    }
  }

  return {
    submit,
    pending,
    /** Vai no onChange do formulário: ao corrigir um campo, o erro antigo sai da tela. */
    clearError: () => setFailure(null),
    /** Erro geral, que não pertence a nenhum campo listado. */
    errorOutside: (fields: string[]) => (failure && !(failure.field && fields.includes(failure.field)) ? failure.message : null),
    errorOf: (field: string) => (failure?.field === field ? failure.message : undefined),
  };
}
