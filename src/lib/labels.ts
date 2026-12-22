import type { DeliveryStatus, EpiFlag } from "./types";

export const CATEGORIES = [
  "Cabeça",
  "Olhos e face",
  "Auditiva",
  "Respiratória",
  "Mãos e braços",
  "Pés e pernas",
  "Tronco e corpo",
  "Queda com diferença de nível",
] as const;

export const FLAG_LABEL: Record<EpiFlag, string> = {
  ca_vencido: "CA vencido",
  ca_7: "CA vence em 7 dias",
  ca_30: "CA vence em 30 dias",
  estoque_baixo: "Estoque baixo",
};

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  em_uso: "Em uso",
  trocar: "Trocar",
  devolvida: "Devolvida",
};

export const CONDITION_LABEL = { bom: "Bom estado", danificado: "Danificado", extraviado: "Extraviado" } as const;
export const ROLE_LABEL = { admin: "Administrador", tecnico: "Técnico de segurança", auditor: "Auditor (só leitura)" } as const;

export const ACTION_LABEL: Record<string, string> = {
  login: "Login",
  criacao: "Criação",
  atualizacao: "Atualização",
  entrega: "Entrega",
  devolucao: "Devolução",
  estoque: "Estoque",
  correcao: "Correção",
  exportacao: "Exportação",
};

/** Nome legível de cada campo gravado na auditoria. */
export const DETAIL_LABEL: Record<string, string> = {
  ca: "CA",
  epi: "EPI",
  matricula: "matrícula",
  titulo: "título",
  inspecao: "inspeção",
  correcao: "correção",
  relatorio: "relatório",
  nao_conformidades: "não conformidades",
  trocar_ate: "trocar até",
  validade_ca: "validade do CA",
  name: "nome",
  category: "categoria",
  ca_number: "CA",
  ca_expires_on: "validade do CA",
  unit_cost_cents: "custo em centavos",
  min_stock: "estoque mínimo",
  lifespan_days: "vida útil em dias",
  active: "ativo",
};

export const ENTITY_LABEL: Record<string, string> = {
  AUTH: "Acesso",
  EPI: "EPI",
  DELIVERY: "Entrega",
  EMPLOYEE: "Colaborador",
  INSPECTION: "Inspeção",
  USER: "Usuário",
  REPORT: "Relatório",
};
