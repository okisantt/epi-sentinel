import { describe, expect, it } from "vitest";
import { createUser, hashPassword, login, logout, userFromToken, verifyPassword } from "@/server/auth";
import { all, openDb } from "@/server/db";
import { updateUser } from "@/server/users";
import { setNow } from "./helpers";

const SYSTEM = { id: null, name: "Sistema" };
const ANA = { name: "Ana", email: "ana@teste.com", password: "senha-bem-longa", role: "admin" as const };

async function withAna() {
  setNow("2026-03-10T15:00:00Z");
  const db = openDb(":memory:");
  return { db, id: await createUser(db, SYSTEM, ANA) };
}

describe("senha", () => {
  it("gera hash com sal e confere", async () => {
    const [first, second] = await Promise.all([hashPassword("abc"), hashPassword("abc")]);
    expect(first).not.toBe(second);
    expect(await verifyPassword("abc", first)).toBe(true);
    expect(await verifyPassword("abd", first)).toBe(false);
  });
});

describe("sessão", () => {
  it("guarda só o hash do token e expira em 8 horas", async () => {
    const { db } = await withAna();
    const { token } = await login(db, "ANA@teste.com", ANA.password);
    expect(all<{ token_hash: string }>(db, "SELECT token_hash FROM sessions")[0].token_hash).not.toBe(token);
    expect(userFromToken(db, token)?.name).toBe("Ana");
    setNow("2026-03-10T23:00:01Z");
    expect(userFromToken(db, token)).toBeNull();
  });

  it("sai de verdade: o token deixa de valer", async () => {
    const { db } = await withAna();
    const { token } = await login(db, ANA.email, ANA.password);
    logout(db, token);
    expect(userFromToken(db, token)).toBeNull();
  });

  it("trocar a senha derruba as sessões abertas", async () => {
    const { db, id } = await withAna();
    const { token } = await login(db, ANA.email, ANA.password);
    await updateUser(db, SYSTEM, id, { name: "Ana", role: "admin", active: true, password: "outra-senha-longa" });
    expect(userFromToken(db, token)).toBeNull();
  });
});

describe("limite de tentativas", () => {
  it("trava o e-mail na sexta tentativa e libera depois de 15 minutos", async () => {
    const { db } = await withAna();
    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(login(db, ANA.email, "errada")).rejects.toMatchObject({ status: 401 });
    }
    await expect(login(db, ANA.email, ANA.password)).rejects.toMatchObject({ status: 429 });
    setNow("2026-03-10T15:15:01Z");
    expect((await login(db, ANA.email, ANA.password)).user.name).toBe("Ana");
  });

  it("dá a mesma resposta para e-mail que não existe", async () => {
    const { db } = await withAna();
    await expect(login(db, "ninguem@teste.com", "x")).rejects.toThrow("E-mail ou senha incorretos.");
    await expect(login(db, ANA.email, "x")).rejects.toThrow("E-mail ou senha incorretos.");
  });
});

it("não deixa o sistema sem administrador", async () => {
  const { db, id } = await withAna();
  await expect(updateUser(db, SYSTEM, id, { name: "Ana", role: "auditor", active: true })).rejects.toThrow(/pelo menos um administrador/);
});
