import { interpretarData, primeiroDiaMes, ultimoDiaMes, hojeSaoPaulo, mesAnteriorInicio } from "@/domain/dates";

export function textoParam(valor: string | string[] | undefined): string {
  if (Array.isArray(valor)) return valor[0] ?? "";
  return valor ?? "";
}

export function numeroParam(valor: string | string[] | undefined): number {
  const texto = textoParam(valor);
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : 1;
}

export function caminhoInterno(valor: string, fallback: string): string {
  if (!valor.startsWith("/") || valor.startsWith("//") || valor.includes("\\") || valor.includes("://")) return fallback;
  return valor;
}

export function consultaUrl(caminho: string, params: Record<string, string | undefined>): string {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    if (valor) busca.set(chave, valor);
  }
  const texto = busca.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}

export function periodoConsulta(de: string, ate: string, tudo: boolean): { de: string; ate: string } | null {
  if (tudo) return null;
  const hoje = hojeSaoPaulo();
  const inicio = interpretarData(de) ?? primeiroDiaMes(hoje);
  let fim = interpretarData(ate) ?? ultimoDiaMes(hoje);
  if (fim < inicio) fim = inicio;
  return { de: inicio, ate: fim };
}

export function atalhosPeriodo() {
  const hoje = hojeSaoPaulo();
  const inicioAnterior = mesAnteriorInicio(hoje);
  const fimAnterior = ultimoDiaMes(inicioAnterior);
  return {
    hoje,
    esteMes: { de: primeiroDiaMes(hoje), ate: ultimoDiaMes(hoje) },
    mesPassado: { de: inicioAnterior, ate: fimAnterior },
  };
}
