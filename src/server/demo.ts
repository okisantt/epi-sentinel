import "server-only";
import { hashPassword, hasUsers, insertUser, type Role } from "./auth";
import { addDays, clock, today } from "./clock";
import { one, type Db } from "./db";
import { deliver, giveBack } from "./deliveries";
import { createEmployee } from "./employees";
import { adjustStock, createEpi } from "./epis";
import { DomainError } from "./errors";
import { createInspection, resolveItem } from "./inspections";

export const DEMO_LOGIN = { email: "admin@episentinel.com", password: "admin123" };
export const demoEnabled = () => process.env.DEMO_MODE === "1";

/** O aviso com a senha de demonstração só aparece se ela servir para entrar neste banco. */
export const demoAvailable = (db: Db) =>
  demoEnabled() && (!hasUsers(db) || Boolean(one(db, "SELECT 1 FROM users WHERE email = ? AND active = 1", DEMO_LOGIN.email)));

const USERS: { name: string; email: string; password: string; role: Role }[] = [
  { name: "Marina Duarte", ...DEMO_LOGIN, role: "admin" },
  { name: "Renata Campos", email: "tecnico@episentinel.com", password: "tecnico123", role: "tecnico" },
  { name: "Paulo Serra", email: "auditor@episentinel.com", password: "auditor123", role: "auditor" },
];

// Números de CA fictícios. [nome, categoria, CA, validade em dias a partir de hoje, custo, estoque, mínimo, vida útil]
const EPIS: [string, string, string, number, number, number, number, number][] = [
  ["Capacete de segurança com jugular", "Cabeça", "90001", 640, 4590, 40, 10, 730],
  ["Óculos de proteção incolor", "Olhos e face", "90002", 410, 1250, 80, 20, 180],
  ["Protetor auricular tipo concha", "Auditiva", "90003", 380, 6200, 30, 8, 365],
  ["Respirador PFF2", "Respiratória", "90004", 5, 390, 200, 60, 30],
  ["Luva de vaqueta", "Mãos e braços", "90005", 520, 1850, 34, 15, 60],
  ["Bota de segurança com biqueira", "Pés e pernas", "90006", 470, 12990, 28, 6, 365],
  ["Cinto paraquedista com talabarte", "Queda com diferença de nível", "90007", 21, 38900, 10, 2, 1095],
  ["Protetor facial", "Olhos e face", "90008", -12, 5400, 15, 4, 365],
];

const PEOPLE: [string, string, string, string, string][] = [
  ["1001", "Ana Ribeiro", "Operadora de produção", "Produção", "PROD001"],
  ["1002", "Bruno Tavares", "Mecânico", "Manutenção", "MAN001"],
  ["1003", "Carla Nogueira", "Almoxarife", "Almoxarifado", "ALM001"],
  ["1004", "Diego Martins", "Eletricista", "Manutenção", "MAN001"],
  ["1005", "Eduarda Lopes", "Operadora de produção", "Produção", "PROD001"],
  ["1006", "Felipe Andrade", "Soldador", "Manutenção", "MAN001"],
  ["1007", "Gabriela Souza", "Técnica de laboratório", "Laboratório", "LAB001"],
  ["1008", "Henrique Prado", "Operador de empilhadeira", "Produção", "PROD001"],
];

// [dias atrás, EPI, colaborador, quantidade]
const DELIVERIES: [number, number, number, number][] = [
  [168, 1, 1, 1], [168, 6, 1, 1], [167, 1, 2, 1], [167, 6, 2, 1], [160, 2, 4, 1], [152, 3, 6, 1],
  [138, 1, 5, 1], [138, 2, 5, 1], [131, 8, 6, 1], [124, 5, 6, 2], [118, 7, 4, 1],
  [102, 6, 8, 1], [101, 1, 8, 1], [95, 5, 2, 2], [88, 4, 7, 10], [84, 2, 7, 1],
  [70, 5, 1, 2], [66, 3, 2, 1], [58, 4, 5, 10], [52, 6, 6, 1], [47, 5, 3, 2],
  [36, 2, 1, 1], [33, 5, 6, 3], [27, 4, 1, 15], [24, 5, 8, 3], [19, 2, 3, 1],
  [12, 5, 2, 3], [9, 4, 7, 15], [6, 1, 6, 1], [4, 5, 5, 3], [2, 3, 8, 1], [1, 6, 7, 1],
];

/** Monta seis meses de operação fictícia passando pelas mesmas regras do sistema, sem atalhos no banco. */
export async function seedDemo(db: Db) {
  if (hasUsers(db)) throw new DomainError("Os dados de demonstração só podem ser criados com o sistema vazio.", 409);
  const hashes = await Promise.all(USERS.map((user) => hashPassword(user.password)));

  const realNow = clock.now;
  const day0 = today();
  const pad = (value: number) => String(value).padStart(2, "0");
  const at = (daysAgo: number, hour: number, minute = 0) => {
    const moment = new Date(`${addDays(day0, -daysAgo)}T${pad(hour)}:${pad(minute)}:00-03:00`);
    clock.now = () => moment;
  };

  try {
    at(175, 8);
    const [admin, tecnica] = USERS.map(({ name, email, role }, index) => ({
      id: insertUser(db, { id: null, name: "Sistema" }, { name, email, role, passwordHash: hashes[index] }),
      name,
    }));

    at(174, 9);
    const epis = EPIS.map(([name, category, ca_number, expires, unit_cost_cents, stock, min_stock, lifespan_days]) =>
      createEpi(db, admin, { name, category, ca_number, ca_expires_on: addDays(day0, expires), unit_cost_cents, stock, min_stock, lifespan_days }).id,
    );
    at(173, 10);
    const people = PEOPLE.map(([registration, name, job_title, department, cost_center]) =>
      createEmployee(db, admin, { registration, name, job_title, department, cost_center }).id,
    );

    const events: [number, () => void][] = DELIVERIES.map(([daysAgo, epi, person, quantity], index) => [
      daysAgo,
      () => {
        at(daysAgo, 7 + (index % 9), (index * 13) % 60);
        deliver(db, tecnica, { epi_id: epis[epi - 1], employee_id: people[person - 1], quantity, delivered_on: addDays(day0, -daysAgo), notes: "" });
      },
    ]);

    events.push(
      [96, () => { at(96, 11, 20); giveBack(db, tecnica, 10, { quantity: 2, condition: "danificado", notes: "Costura aberta" }); }],
      [71, () => { at(71, 15, 5); giveBack(db, tecnica, 14, { quantity: 2, condition: "danificado", notes: "Desgaste normal" }); }],
      [57, () => { at(57, 9, 40); giveBack(db, tecnica, 15, { quantity: 10, condition: "danificado", notes: "Descartável, fim do uso" }); }],
      [40, () => { at(40, 14, 10); adjustStock(db, admin, epis[3], 60, "Compra de reposição"); }],
      [28, () => { at(28, 10, 30); giveBack(db, tecnica, 19, { quantity: 10, condition: "danificado", notes: "Descartável, fim do uso" }); }],
      [11, () => { at(11, 16, 45); giveBack(db, tecnica, 9, { quantity: 1, condition: "bom", notes: "CA vencido, recolhido" }); }],
      [61, () => {
        at(61, 9);
        createInspection(db, tecnica, {
          title: "Uso de EPI na oficina", location: "Oficina mecânica", inspected_on: addDays(day0, -61), notes: "",
          items: [
            { description: "Capacetes com jugular ajustada", conform: true },
            { description: "Luvas sem rasgos", conform: false },
            { description: "Óculos em uso durante o corte", conform: true },
          ],
        });
      }],
      [59, () => { at(59, 13); resolveItem(db, tecnica, 2, "Luvas trocadas no mesmo turno e equipe orientada."); }],
      [22, () => {
        at(22, 10);
        createInspection(db, tecnica, {
          title: "Trabalho em altura", location: "Galpão 2", inspected_on: addDays(day0, -22), notes: "Inspeção com a linha parada.",
          items: [
            { description: "Cintos dentro da validade do CA", conform: true },
            { description: "Talabartes sem desgaste visível", conform: true },
            { description: "Ponto de ancoragem sinalizado", conform: false },
          ],
        });
      }],
      [3, () => {
        at(3, 8, 30);
        createInspection(db, tecnica, {
          title: "Ronda semanal de EPI", location: "Linha de produção 1", inspected_on: addDays(day0, -3), notes: "",
          items: [
            { description: "Protetor auricular em área acima do limite de ruído", conform: false },
            { description: "Botas em bom estado", conform: true },
            { description: "Fichas de EPI assinadas", conform: true },
          ],
        });
      }],
    );

    events.sort(([a], [b]) => b - a).forEach(([, run]) => run());
  } finally {
    clock.now = realNow;
  }
}
