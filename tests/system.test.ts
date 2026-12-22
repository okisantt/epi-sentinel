import { describe, expect, it } from "vitest";
import { formatDay, formatMoney, parseMoney } from "@/lib/format";
import { verifyAudit } from "@/server/audit";
import { addDays, clock, today } from "@/server/clock";
import { getDashboard } from "@/server/dashboard";
import { openDb } from "@/server/db";
import { seedDemo } from "@/server/demo";
import { flagsOf } from "@/server/epis";
import { createInspection, listInspections, resolveItem } from "@/server/inspections";
import { setNow, setup } from "./helpers";

describe("datas", () => {
  it("às 22h no Brasil ainda é o mesmo dia", () => {
    setNow("2026-03-11T01:00:00Z");
    expect(today()).toBe("2026-03-10");
  });

  it("atravessa mês e ano bissexto", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(formatDay("2026-03-09")).toBe("09/03/2026");
  });
});

it("classifica validade do CA e estoque", () => {
  const epi = (ca_expires_on: string, stock = 10) => flagsOf({ ca_expires_on, stock, min_stock: 3 }, "2026-03-10");
  expect(epi("2026-03-09")).toEqual(["ca_vencido"]);
  expect(epi("2026-03-17")).toEqual(["ca_7"]);
  expect(epi("2026-03-18")).toEqual(["ca_30"]);
  expect(epi("2026-04-10")).toEqual([]);
  expect(epi("2027-01-01", 3)).toEqual(["estoque_baixo"]);
});

it("lê e escreve valores em reais", () => {
  expect(parseMoney("1.234,50")).toBe(123450);
  expect(parseMoney("R$ 45,9")).toBe(4590);
  expect(parseMoney("abc")).toBeNull();
  expect(formatMoney(10290)).toBe("R$\u00a0102,90");
});

it("fecha a não conformidade uma vez só", () => {
  const { db, admin } = setup();
  createInspection(db, admin, { title: "Ronda", location: "Linha 1", inspected_on: "2026-03-10", notes: "", items: [{ description: "Capacete", conform: true }, { description: "Luva", conform: false }] });
  expect(listInspections(db)[0].open).toBe(1);
  resolveItem(db, admin, 2, "Trocada");
  expect(listInspections(db)[0].open).toBe(0);
  expect(() => resolveItem(db, admin, 2, "De novo")).toThrow(/já foi corrigida/);
  expect(() => resolveItem(db, admin, 1, "x")).toThrow(/já está conforme/);
});

it("a demonstração passa pelas regras reais e deixa a trilha íntegra", async () => {
  clock.now = () => new Date("2026-12-21T15:00:00Z");
  const db = openDb(":memory:");
  await seedDemo(db);
  expect(verifyAudit(db).ok).toBe(true);
  expect(getDashboard(db).totals).toEqual({ epis: 8, lowStock: 1, in7: 1, in30: 2, activeDeliveries: 27, nonConformities: 2 });
  await expect(seedDemo(db)).rejects.toThrow(/sistema vazio/);
});
