"use client";

import { useState } from "react";
import { Empty } from "./ui";

/** Barras horizontais com o valor escrito ao lado: a leitura não depende da cor nem do tamanho. */
export function Bars({ data }: { data: { label: string; value: number; text: string }[] }) {
  const max = Math.max(...data.map((row) => row.value), 1);
  if (data.length === 0) return <Empty title="Sem entregas ainda">Os números aparecem depois da primeira entrega.</Empty>;
  return (
    <dl className="space-y-3.5">
      {data.map((row) => (
        <div key={row.label}>
          <div className="mb-1.5 flex justify-between gap-4 text-sm">
            <dt className="truncate">{row.label}</dt>
            <dd className="shrink-0 font-semibold tabular-nums">{row.text}</dd>
          </div>
          <div aria-hidden className="h-2 rounded-r bg-wash">
            <div className="h-2 rounded-r bg-brand" style={{ width: `${(row.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </dl>
  );
}

/** Colunas por mês. O mês em foco (mouse, toque ou teclado) mostra o valor; os demais ficam quietos. */
export function Columns({ data, unit }: { data: { label: string; value: number }[]; unit: string }) {
  const [active, setActive] = useState(data.length - 1);
  const max = Math.max(...data.map((row) => row.value), 1);
  return (
    <div className="mt-4">
      <p className="mb-4 text-sm text-muted" aria-live="polite">
        <strong className="text-2xl font-bold tabular-nums text-ink">{data[active].value}</strong> {unit} em {data[active].label}
      </p>
      <div className="flex h-40 items-end gap-3 border-b border-line">
        {data.map((row, index) => (
          <button
            key={row.label}
            type="button"
            aria-label={`${row.label}: ${row.value} ${unit}`}
            onMouseEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
            onClick={() => setActive(index)}
            className="flex h-full flex-1 items-end justify-center"
          >
            <span className={`w-full max-w-10 rounded-t transition-colors ${index === active ? "bg-brand" : "bg-brand/30"}`} style={{ height: `${Math.max((row.value / max) * 100, row.value ? 3 : 0)}%` }} />
          </button>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex gap-3 text-xs text-muted">
        {data.map((row, index) => <span key={row.label} className={`flex-1 text-center ${index === active ? "font-semibold text-ink" : ""}`}>{row.label}</span>)}
      </div>
    </div>
  );
}
