/** Relógio do sistema. Os testes e a carga de demonstração trocam `now` para viajar no tempo. */
export const clock = { now: () => new Date() };

const timeZone = () => process.env.APP_TIMEZONE || "America/Sao_Paulo";

/**
 * O dia de hoje no fuso da operação, em AAAA-MM-DD. Usar toISOString() aqui viraria o dia
 * às 21h no Brasil e adiantaria vencimentos.
 */
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone() }).format(clock.now());
}

export function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export const nowIso = () => clock.now().toISOString();
