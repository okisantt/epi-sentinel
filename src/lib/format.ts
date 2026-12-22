const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const stamp = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" });

export const formatMoney = (cents: number) => money.format(cents / 100);

/** AAAA-MM-DD para DD/MM/AAAA, sem passar por Date para não mudar de dia por causa do fuso. */
export const formatDay = (day: string) => day.split("-").reverse().join("/");

export const formatStamp = (iso: string) => stamp.format(new Date(iso));

export const formatMonth = (month: string) => {
  const names = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const [year, number] = month.split("-");
  return `${names[Number(number) - 1]}/${year.slice(2)}`;
};

/** "45,90" ou "1.234,5" para centavos. Devolve null se não for um valor. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[R$\s.]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

export const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
