import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as createEpiRoute } from "@/app/api/epis/route";
import { GET as reportRoute } from "@/app/api/reports/[name]/route";
import { POST as createUserRoute } from "@/app/api/users/route";
import { createUser, login, type Role } from "@/server/auth";
import { openDb, type Db } from "@/server/db";
import { setNow } from "./helpers";

const holder = globalThis as unknown as { __epiSentinelDb?: Db };
const params = { params: Promise.resolve({}) };
const EPI = { name: "Óculos", category: "Olhos e face", ca_number: "90002", ca_expires_on: "2027-01-01", unit_cost_cents: 1250, min_stock: 5, lifespan_days: 180, stock: 20 };

beforeEach(() => {
  setNow("2026-03-10T15:00:00Z");
  holder.__epiSentinelDb = openDb(":memory:");
});

async function tokenFor(role: Role) {
  const db = holder.__epiSentinelDb!;
  await createUser(db, { id: null, name: "Sistema" }, { name: role, email: `${role}@teste.com`, password: "senha-bem-longa", role });
  return (await login(db, `${role}@teste.com`, "senha-bem-longa")).token;
}

function request(path: string, { token, body, origin = "http://localhost:3000", method = "POST" }: { token?: string; body?: unknown; origin?: string | null; method?: string } = {}) {
  const headers = new Headers({ host: "localhost:3000" });
  if (origin) headers.set("origin", origin);
  if (token) headers.set("cookie", `epi_session=${token}`);
  return new NextRequest(`http://localhost:3000${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
}

describe("proteção dos endpoints", () => {
  it("exige sessão", async () => {
    expect((await createEpiRoute(request("/api/epis", { body: EPI }), params)).status).toBe(401);
  });

  it("recusa pedido vindo de outro site, mesmo com sessão válida", async () => {
    const token = await tokenFor("admin");
    expect((await createEpiRoute(request("/api/epis", { token, body: EPI, origin: "https://outro.com" }), params)).status).toBe(403);
    expect((await createEpiRoute(request("/api/epis", { token, body: EPI, origin: null }), params)).status).toBe(403);
  });

  it("respeita o perfil: auditor não escreve, técnico não cria acesso", async () => {
    const auditor = await tokenFor("auditor");
    const tecnico = await tokenFor("tecnico");
    expect((await createEpiRoute(request("/api/epis", { token: auditor, body: EPI }), params)).status).toBe(403);
    expect((await createUserRoute(request("/api/users", { token: tecnico, body: {} }), params)).status).toBe(403);
    expect((await createEpiRoute(request("/api/epis", { token: tecnico, body: EPI }), params)).status).toBe(200);
  });

  it("aponta o campo inválido", async () => {
    const token = await tokenFor("admin");
    const response = await createEpiRoute(request("/api/epis", { token, body: { ...EPI, ca_number: "12A" } }), params);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "O CA tem só números.", field: "ca_number" });
  });

  it("exporta CSV sem deixar texto virar fórmula no Excel", async () => {
    const token = await tokenFor("admin");
    await createEpiRoute(request("/api/epis", { token, body: { ...EPI, name: "=HYPERLINK(\"x\")" } }), params);
    const response = await reportRoute(request("/api/reports/epis", { token, method: "GET" }), { params: Promise.resolve({ name: "epis" }) });
    expect(await response.text()).toContain(`"'=HYPERLINK(""x"")";Olhos e face;90002;01/01/2027;20;5;0;12,5`);
  });
});
