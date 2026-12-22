import { describe, expect, it } from "vitest";
import { listAudit, verifyAudit } from "@/server/audit";
import { run } from "@/server/db";
import { adjustStock } from "@/server/epis";
import { setup } from "./helpers";

function withHistory() {
  const context = setup();
  adjustStock(context.db, context.admin, context.epi.id, 5, "Compra");
  adjustStock(context.db, context.admin, context.epi.id, -2, "Contagem");
  return context;
}

describe("trilha de auditoria", () => {
  it("confere a cadeia inteira", () => {
    const { db } = withHistory();
    expect(verifyAudit(db)).toMatchObject({ ok: true, total: 5, brokenAt: null });
  });

  it("o banco recusa alterar ou apagar registros", () => {
    const { db } = withHistory();
    expect(() => run(db, "UPDATE audit_log SET user_name = 'Outro' WHERE id = 1")).toThrow(/não pode ser alterada/);
    expect(() => run(db, "DELETE FROM audit_log WHERE id = 1")).toThrow(/não pode ser apagada/);
  });

  it("acusa o registro adulterado mesmo sem os gatilhos", () => {
    const { db } = withHistory();
    db.exec("DROP TRIGGER audit_log_no_update");
    run(db, "UPDATE audit_log SET details = replace(details, 'Compra', 'Doação') WHERE id = 4");
    expect(verifyAudit(db)).toMatchObject({ ok: false, brokenAt: 4 });
  });

  it("acusa registro removido do meio", () => {
    const { db } = withHistory();
    db.exec("DROP TRIGGER audit_log_no_delete");
    run(db, "DELETE FROM audit_log WHERE id = 3");
    expect(verifyAudit(db)).toMatchObject({ ok: false, brokenAt: 4 });
  });

  it("não grava nada quando a operação falha", () => {
    const { db, admin, epi } = withHistory();
    expect(() => adjustStock(db, admin, epi.id, -999, "Erro")).toThrow(/negativo/);
    expect(verifyAudit(db).total).toBe(5);
  });

  it("trata % e _ da busca como texto", () => {
    const { db } = withHistory();
    expect(listAudit(db, { search: "%" })).toHaveLength(0);
    expect(listAudit(db, { search: "Compra" })).toHaveLength(1);
  });
});
