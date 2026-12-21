const FUSO = "America/Sao_Paulo";
const OFFSET_SP = "-03:00";

export function dataIsoValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  if (ano < 2000 || ano > 2100) return false;
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

export function adicionarDias(iso: string, quantidade: number): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  data.setUTCDate(data.getUTCDate() + quantidade);
  return data.toISOString().slice(0, 10);
}

export function interpretarData(valor: string): string | null {
  const texto = valor.trim();
  if (dataIsoValida(texto)) return texto;
  const brasileiro = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!brasileiro) return null;
  const iso = `${brasileiro[3]}-${brasileiro[2]}-${brasileiro[1]}`;
  return dataIsoValida(iso) ? iso : null;
}

export type MotivoPeriodo = "invalida" | "ordem" | "longo";

export function enumerarDias(
  inicio: string,
  fim: string,
  maximo = 62,
): { ok: true; dias: string[] } | { ok: false; motivo: MotivoPeriodo } {
  if (!dataIsoValida(inicio) || !dataIsoValida(fim)) return { ok: false, motivo: "invalida" };
  if (fim < inicio) return { ok: false, motivo: "ordem" };
  const dias: string[] = [];
  let cursor = inicio;
  while (cursor <= fim) {
    dias.push(cursor);
    if (dias.length > maximo) return { ok: false, motivo: "longo" };
    cursor = adicionarDias(cursor, 1);
  }
  return { ok: true, dias };
}

export function formatarDataBR(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function formatarPeriodo(inicio: string, fim: string): string {
  if (inicio === fim) return formatarDataBR(inicio);
  return `${formatarDataBR(inicio)} a ${formatarDataBR(fim)}`;
}

export function rotuloPgto(iso: string): string {
  const [, mes, dia] = iso.split("-");
  return `PGTO ${dia}.${mes}`;
}

export function hojeSaoPaulo(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(agora);
}

export function formatarDataHoraSP(data: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(data);
}

export function inicioDoDiaSP(iso: string): Date {
  return new Date(`${iso}T00:00:00${OFFSET_SP}`);
}

export function fimDoDiaSP(iso: string): Date {
  return new Date(`${iso}T23:59:59.999${OFFSET_SP}`);
}

export function primeiroDiaMes(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function ultimoDiaMes(iso: string): string {
  const [ano, mes] = iso.split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes, 0));
  return data.toISOString().slice(0, 10);
}

export function mesAnteriorInicio(iso: string): string {
  return `${adicionarDias(primeiroDiaMes(iso), -1).slice(0, 7)}-01`;
}

export function chaveMes(iso: string): string {
  return iso.slice(0, 7);
}

export function rotuloMes(anoMes: string): string {
  const [ano, mes] = anoMes.split("-").map(Number);
  const nome = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(ano, mes - 1, 1)));
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

export function diaDaSemanaCurto(iso: string): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(ano, mes - 1, dia)),
  );
}
