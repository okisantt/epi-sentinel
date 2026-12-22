import "server-only";
import { record, type Actor } from "./audit";
import { hashPassword, type Role, type User } from "./auth";
import { all, one, run, tx, type Db } from "./db";
import { DomainError, notFound } from "./errors";

export const listUsers = (db: Db) =>
  all<User>(db, "SELECT id, name, email, role, active, created_at FROM users ORDER BY active DESC, name COLLATE NOCASE");

export type UserChange = { name: string; role: Role; active: boolean; password?: string };

export async function updateUser(db: Db, actor: Actor, id: number, input: UserChange) {
  const password = input.password ? await hashPassword(input.password) : null;
  return tx(db, () => {
    const before = one<User>(db, "SELECT id, name, email, role, active, created_at FROM users WHERE id = ?", id);
    if (!before) throw notFound("Acesso");
    const losesAdmin = before.role === "admin" && before.active && (input.role !== "admin" || !input.active);
    const admins = one<{ n: number }>(db, "SELECT COUNT(*) n FROM users WHERE role = 'admin' AND active = 1")!.n;
    if (losesAdmin && admins === 1) throw new DomainError("O sistema precisa de pelo menos um administrador ativo.", 409, "role");

    run(
      db,
      "UPDATE users SET name = ?, role = ?, active = ?, password_hash = COALESCE(?, password_hash) WHERE id = ?",
      input.name, input.role, input.active ? 1 : 0, password, id,
    );
    // Trocar senha, perfil ou desativar derruba as sessões abertas daquela pessoa.
    if (password || !input.active || input.role !== before.role) run(db, "DELETE FROM sessions WHERE user_id = ?", id);
    record(db, actor, "atualizacao", "USER", id, {
      nome: input.name, perfil: input.role, ativo: input.active, senha_trocada: Boolean(password),
    });
  });
}
