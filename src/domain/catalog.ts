export const MOTIVOS = [
  { valor: "Cobertura de atestado", exigeAtestado: true, exigeAusente: true },
  { valor: "Falta por atestado", exigeAtestado: true, exigeAusente: true },
  { valor: "Cobertura de férias", exigeAtestado: false, exigeAusente: true },
  { valor: "Cobertura de folga", exigeAtestado: false, exigeAusente: true },
  { valor: "Cobertura de falta", exigeAtestado: false, exigeAusente: true },
  { valor: "Afastamento", exigeAtestado: false, exigeAusente: true },
  { valor: "Demanda extra", exigeAtestado: false, exigeAusente: false },
  { valor: "Treinamento", exigeAtestado: false, exigeAusente: false },
  { valor: "Outro", exigeAtestado: false, exigeAusente: false },
] as const;

export const FUNCOES = [
  "Técnico de Enfermagem",
  "Enfermeiro",
  "Cuidador de Idosos",
  "Auxiliar de Limpeza",
  "Recepcionista",
  "Motorista",
  "Cozinheiro",
] as const;

export const POSTOS_SUGERIDOS = [
  "Posto Centro",
  "Posto Norte",
  "Posto Sul",
  "UBS Jardim das Flores",
  "Hospital Dia Humana",
  "Residencial Vila Nova",
  "Clínica Esperança",
] as const;

export const STATUS_DIARIA = ["PENDENTE_REVISAO", "A_PAGAR", "PAGA", "RECUSADA", "CANCELADA"] as const;
export type StatusDiaria = (typeof STATUS_DIARIA)[number];

export const ROTULO_STATUS: Record<StatusDiaria, string> = {
  PENDENTE_REVISAO: "Pendente de revisão",
  A_PAGAR: "A pagar",
  PAGA: "Paga",
  RECUSADA: "Recusada",
  CANCELADA: "Cancelada",
};

export const VALIDADES = ["NAO_APLICA", "PENDENTE", "VALIDO", "INVALIDO"] as const;
export type ValidadeAtestado = (typeof VALIDADES)[number];

export const ROTULO_VALIDADE: Record<ValidadeAtestado, string> = {
  NAO_APLICA: "Não se aplica",
  PENDENTE: "Pendente",
  VALIDO: "Válido",
  INVALIDO: "Inválido",
};

export function semAcento(valor: string): string {
  return valor.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
}

export function motivoConhecido(motivo: string) {
  return MOTIVOS.find((item) => item.valor === motivo);
}

export function motivoExigeAtestado(motivo: string): boolean {
  const conhecido = motivoConhecido(motivo);
  if (conhecido) return conhecido.exigeAtestado;
  return semAcento(motivo).includes("atestado");
}

export function motivoExigeAusente(motivo: string): boolean {
  const conhecido = motivoConhecido(motivo);
  if (conhecido) return conhecido.exigeAusente;
  const texto = semAcento(motivo);
  return texto.includes("cobertura") || texto.includes("atestado") || texto.includes("afastamento") || texto.includes("falta");
}

export function motivoPermitido(motivo: string): boolean {
  if (motivoConhecido(motivo)) return true;
  const texto = motivo.trim();
  return texto.length >= 3 && texto.length <= 80 && motivoExigeAtestado(texto);
}

export function situacaoAtestado(motivo: string, validade: string, anexos: number): string {
  if (!motivoExigeAtestado(motivo) && validade === "NAO_APLICA") return "Não se aplica";
  if (anexos <= 0) return "Sem anexo";
  if (validade === "VALIDO") return "Válido";
  if (validade === "INVALIDO") return "Inválido";
  return "Pendente";
}

export function rotuloStatus(status: string): string {
  if (status in ROTULO_STATUS) return ROTULO_STATUS[status as StatusDiaria];
  return status;
}
