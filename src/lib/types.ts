/** Tipos que atravessam servidor e navegador. */
export type EpiFlag = "ca_vencido" | "ca_7" | "ca_30" | "estoque_baixo";

export type Epi = {
  id: number;
  name: string;
  category: string;
  ca_number: string;
  ca_expires_on: string;
  unit_cost_cents: number;
  stock: number;
  min_stock: number;
  lifespan_days: number;
  active: number;
  in_use: number;
  flags: EpiFlag[];
};

export type Employee = {
  id: number;
  registration: string;
  name: string;
  job_title: string;
  department: string;
  cost_center: string;
  active: number;
  open_deliveries: number;
  overdue: number;
};

export type DeliveryStatus = "em_uso" | "trocar" | "devolvida";

export type Delivery = {
  id: number;
  epi_id: number;
  epi_name: string;
  employee_id: number;
  employee_name: string;
  registration: string;
  department: string;
  cost_center: string;
  quantity: number;
  returned_quantity: number;
  unit_cost_cents: number;
  ca_number: string;
  delivered_on: string;
  replace_by: string;
  notes: string;
  status: DeliveryStatus;
};

export type InspectionItem = {
  id: number;
  inspection_id: number;
  description: string;
  conform: number;
  correction: string;
  resolved_on: string | null;
};

export type Inspection = {
  id: number;
  title: string;
  location: string;
  inspected_on: string;
  notes: string;
  inspector: string;
  items: InspectionItem[];
  open: number;
};

export type Attention = { key: string; level: "critico" | "alerta"; title: string; detail: string; href: string };

export type Dashboard = {
  totals: { epis: number; lowStock: number; in7: number; in30: number; activeDeliveries: number; nonConformities: number };
  topEpis: { name: string; quantity: number }[];
  costByCenter: { cost_center: string; cents: number }[];
  byMonth: { month: string; quantity: number }[];
  attention: Attention[];
};
