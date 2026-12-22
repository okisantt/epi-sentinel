import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { record, type Actor } from "./audit";
import { clock, nowIso } from "./clock";
import { insert, one, run, tx, type Db } from "./db";
import { DomainError } from "./errors";

export type Role = "admin" | "tecnico" | "auditor";
export type User = { id: number; name: string; email: string; role: Role; active: number; created_at: string };

export const SESSION_COOKIE = "epi_session";
export const SESSION_HOURS = 8;
const WINDOW_MINUTES = 15;
const MAX_PER_EMAIL = 5;
const MAX_PER_ADDRESS = 30;

// Parâmetros do scrypt gravados junto do hash, para poder endurecer depois sem invalidar senhas antigas.
const COST = { log2N: 15, r: 8, p: 3 };

const derive = (password: string, salt: Buffer, cost: typeof COST) =>
  new Promise<Buffer>((resolve, reject) => {
    const options: ScryptOptions = { N: 2 ** cost.log2N, r: cost.r, p: cost.p, maxmem: 96 * 1024 * 1024 };
    scrypt(password.normalize("NFKC"), salt, 32, options, (error, key) => (error ? reject(error) : resolve(key)));
  });

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ["scrypt", COST.log2N, COST.r, COST.p, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, log2N, r, p, salt, key] = stored.split("$");
  if (scheme !== "scrypt" || !key) return false;
  const expected = Buffer.from(key, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"), { log2N: Number(log2N), r: Number(r), p: Number(p) });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function failures(db: Db, key: string) {
  const since = new Date(clock.now().getTime() - WINDOW_MINUTES * 60_000).toISOString();
  return one<{ n: number }>(db, "SELECT COUNT(*) n FROM login_attempts WHERE key = ? AND at > ?", key, since)!.n;
}

/** Hash usado quando o e-mail não existe, para a resposta demorar o mesmo tempo nos dois casos. */
let decoy: Promise<string> | undefined;

export async function login(db: Db, email: string, password: string, address = "local") {
  const emailKey = `email:${email.trim().toLowerCase()}`;
  const addressKey = `ip:${address}`;
  if (failures(db, emailKey) >= MAX_PER_EMAIL || failures(db, addressKey) >= MAX_PER_ADDRESS) {
    throw new DomainError(`Muitas tentativas. Aguarde ${WINDOW_MINUTES} minutos e tente de novo.`, 429);
  }

  const user = one<User & { password_hash: string }>(db, "SELECT * FROM users WHERE email = ? AND active = 1", email.trim());
  decoy ??= hashPassword(randomBytes(16).toString("hex"));
  const valid = await verifyPassword(password, user?.password_hash ?? (await decoy));

  if (!user || !valid) {
    for (const key of [emailKey, addressKey]) run(db, "INSERT INTO login_attempts (key, at) VALUES (?, ?)", key, nowIso());
    throw new DomainError("E-mail ou senha incorretos.", 401);
  }

  const token = randomBytes(32).toString("base64url");
  const expires = new Date(clock.now().getTime() + SESSION_HOURS * 3_600_000);
  tx(db, () => {
    run(db, "DELETE FROM login_attempts WHERE key = ?", emailKey);
    run(db, "DELETE FROM sessions WHERE expires_at <= ?", nowIso());
    // Só o hash do token vai para o banco: quem copiar o arquivo não consegue abrir sessões.
    run(db, "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)", sha256(token), user.id, nowIso(), expires.toISOString());
    record(db, user, "login", "AUTH", user.id, { email: user.email });
  });
  return { token, expires, user: publicUser(user) };
}

export function userFromToken(db: Db, token: string | undefined): User | null {
  if (!token) return null;
  const user = one<User>(
    db,
    `SELECT u.id, u.name, u.email, u.role, u.active, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`,
    sha256(token),
    nowIso(),
  );
  return user ?? null;
}

export function logout(db: Db, token: string | undefined) {
  if (token) run(db, "DELETE FROM sessions WHERE token_hash = ?", sha256(token));
}

export const publicUser = ({ id, name, email, role, active, created_at }: User): User => ({ id, name, email, role, active, created_at });

export const hasUsers = (db: Db) => one<{ n: number }>(db, "SELECT COUNT(*) n FROM users")!.n > 0;

export type NewUser = { name: string; email: string; password: string; role: Role };

/** Cria um acesso. No primeiro uso não há ninguém logado: quem assina o registro é o próprio sistema. */
export async function createUser(db: Db, actor: Actor, input: NewUser) {
  const passwordHash = await hashPassword(input.password);
  return tx(db, () => insertUser(db, actor, { ...input, passwordHash }));
}

export function insertUser(db: Db, actor: Actor, input: Omit<NewUser, "password"> & { passwordHash: string }) {
  if (one(db, "SELECT 1 FROM users WHERE email = ?", input.email)) {
    throw new DomainError("Já existe um acesso com este e-mail.", 409, "email");
  }
  const id = insert(
    db,
    "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
    input.name, input.email, input.passwordHash, input.role, nowIso(),
  );
  record(db, actor, "criacao", "USER", id, { nome: input.name, email: input.email, perfil: input.role });
  return id;
}
