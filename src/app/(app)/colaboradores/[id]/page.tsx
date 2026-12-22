import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDay } from "@/lib/format";
import { CONDITION_LABEL } from "@/lib/labels";
import { today } from "@/server/clock";
import { getDb } from "@/server/db";
import { deliveriesOf, returnsOf } from "@/server/deliveries";
import { getEmployee } from "@/server/employees";
import { DomainError } from "@/server/errors";
import { requireUser } from "@/server/session";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Ficha de EPI" };

/** Ficha de EPI pronta para imprimir e assinar: o registro de fornecimento que a NR-6 pede. */
export default async function EmployeeSheet({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const id = Number((await params).id);
  const db = getDb();
  const employee = load(id);
  const deliveries = deliveriesOf(db, employee.id);
  const returns = returnsOf(db, employee.id);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-print mb-4 flex items-center justify-between gap-4">
        <Link href="/colaboradores" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={17} /> Colaboradores</Link>
        <PrintButton />
      </div>

      <article className="sheet rounded-xl border border-line bg-white p-6 shadow-card sm:p-10">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
          <div>
            <h1 className="text-xl font-bold">Ficha de controle de EPI</h1>
            <p className="text-sm text-muted">Registro de fornecimento, NR-6</p>
          </div>
          <p className="text-sm text-muted">Emitida em {formatDay(today())}</p>
        </header>

        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 border-b border-line py-5 text-sm sm:grid-cols-3">
          {[["Nome", employee.name], ["Matrícula", employee.registration], ["Função", employee.job_title], ["Setor", employee.department], ["Centro de custo", employee.cost_center]].map(([label, value]) => (
            <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>
          ))}
        </dl>

        <p className="py-5 text-sm leading-relaxed">
          Declaro que recebi gratuitamente os equipamentos de proteção individual listados abaixo, em bom estado, com orientação sobre o uso,
          a guarda e a conservação. Comprometo-me a usá-los apenas para a finalidade a que se destinam e a comunicar qualquer alteração que os
          torne impróprios para uso.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <thead>
              <tr className="border-y border-ink text-left text-xs">
                {["Entrega", "EPI", "CA", "Qtd.", "Trocar até", "Devolução", "Assinatura"].map((head) => <th key={head} className="py-2 pr-3 font-semibold">{head}</th>)}
              </tr>
            </thead>
            <tbody>
              {deliveries.map((delivery) => (
                <tr key={delivery.id} className="border-b border-line align-top">
                  <td className="py-2.5 pr-3 tabular-nums">{formatDay(delivery.delivered_on)}</td>
                  <td className="py-2.5 pr-3 font-medium">{delivery.epi_name}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{delivery.ca_number}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{delivery.quantity}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{formatDay(delivery.replace_by)}</td>
                  <td className="py-2.5 pr-3 text-xs">
                    {returns.filter((item) => item.delivery_id === delivery.id).map((item, index) => (
                      <span key={index} className="block">{formatDay(item.returned_on)}, {item.quantity} ({CONDITION_LABEL[item.condition].toLowerCase()})</span>
                    ))}
                  </td>
                  <td className="w-36 border-b border-ink/40 py-2.5" />
                </tr>
              ))}
              {deliveries.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-muted">Nenhum EPI entregue até agora.</td></tr>}
            </tbody>
          </table>
        </div>

        <footer className="grid gap-10 pt-16 text-center text-xs text-muted sm:grid-cols-2">
          <p className="border-t border-ink/60 pt-2">{employee.name}</p>
          <p className="border-t border-ink/60 pt-2">Responsável pela entrega</p>
        </footer>
      </article>
    </div>
  );

  function load(employeeId: number) {
    try {
      return getEmployee(db, employeeId);
    } catch (error) {
      if (error instanceof DomainError) notFound();
      throw error;
    }
  }
}
