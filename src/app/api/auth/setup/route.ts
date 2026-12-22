import { createUser, hasUsers } from "@/server/auth";
import { DomainError } from "@/server/errors";
import { route } from "@/server/http";
import { setupSchema } from "@/server/schemas";

/** Primeiro acesso: cria o administrador. Depois que existe alguém, a rota se fecha sozinha. */
export const POST = route("public", setupSchema, async ({ db, body }) => {
  if (hasUsers(db)) throw new DomainError("O sistema já foi configurado. Entre com o seu acesso.", 409);
  await createUser(db, { id: null, name: "Sistema" }, { ...body, role: "admin" });
});
