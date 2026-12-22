import { Calendar, CircleX, Clock, Download, Package, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Bars, Columns } from "@/components/charts";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { formatMoney, formatMonth } from "@/lib/format";
import { getDashboard } from "@/server/dashboard";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  await requireUser();
  const { totals, topEpis, costByCenter, byMonth, attention } = getDashboard(getDb());

  const cards: { label: string; value: number; href: string; icon: LucideIcon; tone: string }[] = [
    { label: "Total de EPIs", value: totals.epis, href: "/epis", icon: Package, tone: "bg-[#f0f6fe] text-brand" },
    { label: "Estoque baixo", value: totals.lowStock, href: "/epis?filtro=estoque_baixo", icon: TriangleAlert, tone: "bg-[#fffbec] text-[#b45f06]" },
    { label: "CA vence em 7 dias", value: totals.in7, href: "/epis?filtro=ca_7", icon: Clock, tone: "bg-[#fdf2f2] text-danger" },
    { label: "CA vence em 30 dias", value: totals.in30, href: "/epis?filtro=ca_30", icon: Calendar, tone: "bg-[#fef4ea] text-[#c2410c]" },
    { label: "Entregas em uso", value: totals.activeDeliveries, href: "/entregas", icon: Download, tone: "bg-[#f1fdf4] text-[#15803d]" },
    { label: "Não conformidades", value: totals.nonConformities, href: "/inspecoes", icon: CircleX, tone: "bg-[#faf5ff] text-[#7e22ce]" },
  ];

  return (
    <>
      <PageHeader title="Dashboard" description="Visão geral do sistema de EPIs" />

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        {cards.map(({ label, value, href, icon: Icon, tone }) => (
          <Link key={label} href={href} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-4 shadow-card transition-colors hover:border-brand/45 sm:px-6 sm:py-5">
            <span>
              <span className="block text-sm text-muted">{label}</span>
              <strong className="mt-0.5 block text-3xl font-bold tabular-nums tracking-tight">{value}</strong>
            </span>
            <span className={`hidden size-12 shrink-0 place-items-center rounded-xl sm:grid ${tone}`}><Icon size={23} /></span>
          </Link>
        ))}
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <h2 className="px-6 pt-5 font-bold">Precisa de atenção</h2>
          {attention.length === 0 ? (
            <Empty title="Nada pendente">CA, estoque e trocas estão em dia.</Empty>
          ) : (
            <ul className="mt-2 max-h-80 divide-y divide-line overflow-y-auto px-6 pb-3">
              {attention.map((item) => (
                <li key={item.key}>
                  <Link href={item.href} className="flex items-start justify-between gap-4 py-3 hover:text-brand-dark">
                    <span>
                      <span className="block text-sm font-semibold">{item.title}</span>
                      <span className="block text-sm text-muted">{item.detail}</span>
                    </span>
                    <Badge tone={item.level === "critico" ? "danger" : "warn"}>{item.level === "critico" ? "Crítico" : "Alerta"}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="font-bold">EPIs entregues por mês</h2>
          <Columns data={byMonth.map((row) => ({ label: formatMonth(row.month), value: row.quantity }))} unit="unidades" />
        </Card>

        <Card className="p-6">
          <h2 className="mb-5 font-bold">EPIs mais entregues</h2>
          <Bars data={topEpis.map((row) => ({ label: row.name, value: row.quantity, text: `${row.quantity} un` }))} />
        </Card>

        <Card className="p-6">
          <h2 className="mb-5 font-bold">Custo por centro de custo</h2>
          <Bars data={costByCenter.map((row) => ({ label: row.cost_center, value: row.cents, text: formatMoney(row.cents) }))} />
        </Card>
      </div>
    </>
  );
}
