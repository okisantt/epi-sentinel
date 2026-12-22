import { z } from "zod";
import { CATEGORIES } from "@/lib/labels";

const text = (label: string, max = 120) =>
  z.string({ error: `Preencha ${label}.` }).trim().min(1, `Preencha ${label}.`).max(max, `Use até ${max} caracteres em ${label}.`);

const optionalText = (max = 500) => z.string().trim().max(max, `Use até ${max} caracteres.`).default("");

const day = (label: string) =>
  z
    .string({ error: `Informe ${label}.` })
    .regex(/^\d{4}-\d{2}-\d{2}$/, `Informe ${label}.`)
    .refine((value) => new Date(`${value}T00:00:00Z`).toISOString().startsWith(value), `A data em ${label} não existe.`);

const whole = (label: string, min: number, max = 1_000_000) =>
  z
    .number({ error: `Informe ${label} em número.` })
    .int(`${label} precisa ser um número inteiro.`)
    .min(min, min > 0 ? `${label} precisa ser pelo menos ${min}.` : `${label} não pode ser negativo.`)
    .max(max, `${label} passou do limite.`);

const email = z.email("Informe um e-mail válido.").max(200).transform((value) => value.toLowerCase());
const password = z.string().min(10, "Use uma senha com pelo menos 10 caracteres.").max(200);
const role = z.enum(["admin", "tecnico", "auditor"], "Escolha um perfil.");

export const loginSchema = z.object({ email: z.string().min(1, "Informe o e-mail.").max(200), password: z.string().min(1, "Informe a senha.").max(200) });
export const setupSchema = z.object({ name: text("o nome"), email, password });

const epi = z.object({
  name: text("o nome"),
  category: z.enum(CATEGORIES, "Escolha uma categoria."),
  ca_number: text("o número do CA", 20).regex(/^\d+$/, "O CA tem só números."),
  ca_expires_on: day("a validade do CA"),
  unit_cost_cents: whole("O custo", 0, 100_000_000),
  min_stock: whole("O estoque mínimo", 0),
  lifespan_days: whole("A vida útil", 1, 36_500),
});
export const epiCreateSchema = epi.extend({ stock: whole("O estoque inicial", 0) });
export const epiUpdateSchema = epi.extend({ active: z.boolean() });
export const stockSchema = z.object({
  change: whole("O movimento", -1_000_000).refine((value) => value !== 0, "Informe quantas unidades entraram ou saíram."),
  reason: text("o motivo", 200),
});

const employee = z.object({
  registration: text("a matrícula", 30),
  name: text("o nome"),
  job_title: text("a função"),
  department: text("o setor"),
  cost_center: text("o centro de custo", 30).transform((value) => value.toUpperCase()),
});
export const employeeCreateSchema = employee;
export const employeeUpdateSchema = employee.extend({ active: z.boolean() });

export const deliverySchema = z.object({
  epi_id: whole("O EPI", 1),
  employee_id: whole("O colaborador", 1),
  quantity: whole("A quantidade", 1, 10_000),
  delivered_on: day("a data da entrega"),
  notes: optionalText(),
});
export const returnSchema = z.object({
  quantity: whole("A quantidade", 1, 10_000),
  condition: z.enum(["bom", "danificado", "extraviado"], "Escolha o estado do EPI."),
  notes: optionalText(),
});

export const inspectionSchema = z.object({
  title: text("o título"),
  location: text("o local"),
  inspected_on: day("a data da inspeção"),
  notes: optionalText(),
  items: z
    .array(z.object({ description: text("a descrição do item", 200), conform: z.boolean() }))
    .min(1, "Inclua pelo menos um item na inspeção.")
    .max(60, "Use até 60 itens por inspeção."),
});
export const resolveSchema = z.object({ correction: text("a correção aplicada", 500) });

export const userCreateSchema = z.object({ name: text("o nome"), email, password, role });
export const userUpdateSchema = z.object({ name: text("o nome"), role, active: z.boolean(), password: password.optional() });
