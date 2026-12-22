import { describe, expect, it } from "vitest";
import { deliver, getDelivery, giveBack, listDeliveries } from "@/server/deliveries";
import { updateEmployee } from "@/server/employees";
import { getEpi, updateEpi } from "@/server/epis";
import { setNow, setup } from "./helpers";

const base = { quantity: 2, delivered_on: "2026-03-10", notes: "" };

describe("entrega", () => {
  it("baixa o estoque e calcula a data de troca pela vida útil", () => {
    const { db, admin, employee, epi } = setup();
    const delivery = deliver(db, admin, { ...base, epi_id: epi.id, employee_id: employee.id });
    expect(getEpi(db, epi.id).stock).toBe(8);
    expect(delivery.replace_by).toBe("2026-05-09");
    expect(delivery.status).toBe("em_uso");
  });

  it("recusa EPI com CA vencido e não mexe no estoque", () => {
    const { db, admin, employee, epi } = setup({ ca_expires_on: "2026-03-09" });
    expect(() => deliver(db, admin, { ...base, epi_id: epi.id, employee_id: employee.id })).toThrow(/CA 90005 venceu/);
    expect(getEpi(db, epi.id).stock).toBe(10);
    expect(listDeliveries(db)).toHaveLength(0);
  });

  it("aceita o EPI no último dia de validade do CA", () => {
    const { db, admin, employee, epi } = setup({ ca_expires_on: "2026-03-10" });
    expect(deliver(db, admin, { ...base, epi_id: epi.id, employee_id: employee.id }).id).toBe(1);
  });

  it("recusa quantidade acima do estoque e data futura", () => {
    const { db, admin, employee, epi } = setup();
    const input = { ...base, epi_id: epi.id, employee_id: employee.id };
    expect(() => deliver(db, admin, { ...input, quantity: 11 })).toThrow(/tem 10/);
    expect(() => deliver(db, admin, { ...input, delivered_on: "2026-03-11" })).toThrow(/futura/);
  });

  it("guarda custo e CA do dia, mesmo que o cadastro mude depois", () => {
    const { db, admin, employee, epi } = setup();
    const { id } = deliver(db, admin, { ...base, epi_id: epi.id, employee_id: employee.id });
    updateEpi(db, admin, epi.id, { ...epi, ca_number: "91111", unit_cost_cents: 9999, active: true });
    expect(getDelivery(db, id)).toMatchObject({ ca_number: "90005", unit_cost_cents: 1850 });
  });

  it("avisa que passou da troca depois do prazo", () => {
    const { db, admin, employee, epi } = setup();
    const { id } = deliver(db, admin, { ...base, epi_id: epi.id, employee_id: employee.id });
    setNow("2026-05-09T15:00:00Z");
    expect(getDelivery(db, id).status).toBe("em_uso");
    setNow("2026-05-10T15:00:00Z");
    expect(getDelivery(db, id).status).toBe("trocar");
  });
});

describe("devolução", () => {
  it("só volta ao estoque o que está em bom estado", () => {
    const { db, admin, employee, epi } = setup();
    const { id } = deliver(db, admin, { ...base, quantity: 3, epi_id: epi.id, employee_id: employee.id });
    giveBack(db, admin, id, { quantity: 1, condition: "danificado", notes: "" });
    expect(getEpi(db, epi.id).stock).toBe(7);
    const closed = giveBack(db, admin, id, { quantity: 2, condition: "bom", notes: "" });
    expect(getEpi(db, epi.id).stock).toBe(9);
    expect(closed.status).toBe("devolvida");
  });

  it("não aceita devolver mais do que está com a pessoa", () => {
    const { db, admin, employee, epi } = setup();
    const { id } = deliver(db, admin, { ...base, epi_id: epi.id, employee_id: employee.id });
    expect(() => giveBack(db, admin, id, { quantity: 3, condition: "bom", notes: "" })).toThrow(/Faltam devolver 2/);
    giveBack(db, admin, id, { quantity: 2, condition: "bom", notes: "" });
    expect(() => giveBack(db, admin, id, { quantity: 1, condition: "bom", notes: "" })).toThrow(/já foi devolvida/);
  });
});

it("não desliga colaborador com EPI em uso", () => {
  const { db, admin, employee, epi } = setup();
  const { id } = deliver(db, admin, { ...base, epi_id: epi.id, employee_id: employee.id });
  expect(() => updateEmployee(db, admin, employee.id, { ...employee, active: false })).toThrow(/devolução/);
  giveBack(db, admin, id, { quantity: 2, condition: "extraviado", notes: "" });
  expect(updateEmployee(db, admin, employee.id, { ...employee, active: false }).active).toBe(0);
});
