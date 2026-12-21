import { apenasDigitos, cpfValido } from "./cpf";
import { motivoExigeAtestado, motivoExigeAusente, motivoPermitido } from "./catalog";
import { enumerarDias } from "./dates";
import { calcularTotal } from "./money";

export const MAX_ANEXO_BYTES = 8 * 1024 * 1024;
export const MIN_JUSTIFICATIVA = 15;
export const MAX_VALOR_DIA_CENTAVOS = 1_000_000;
export const MAX_TOTAL_CENTAVOS = 20_000_000;

const MIMES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

export type ErrosLancamento = Record<string, string>;

export type EntradaLancamento = {
  dataInicial: string;
  dataFinal: string;
  valorDiaCentavos: number;
  ajustarTotal: boolean;
  totalCentavos: number | null;
  totalJustificativa: string;
  posto: string;
  motivo: string;
  nomeAusente: string;
  funcao: string;
  nomeDiarista: string;
  cpf: string;
  banco: string;
  chavePix: string;
  solicitanteId: string;
  observacao: string;
  overrideJustificativa: string;
  quantidadeExatos: number;
  podeOverride: boolean;
};

export type LancamentoValido = {
  dataInicial: string;
  dataFinal: string;
  datas: string[];
  quantidade: number;
  valorDiaCentavos: number;
  totalCentavos: number;
  totalJustificativa: string | null;
  posto: string;
  motivo: string;
  nomeAusente: string | null;
  funcao: string;
  nomeDiarista: string;
  cpf: string;
  banco: string;
  chavePix: string;
  solicitanteId: string;
  observacao: string | null;
  overrideJustificativa: string | null;
  exigeAtestado: boolean;
};

export function limparLinha(valor: string, maximo: number): string {
  return valor.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, maximo);
}

export function resolverMime(tipo: string, nome: string): string | null {
  const limpo = tipo.toLowerCase().split(";")[0]?.trim() ?? "";
  if (MIMES[limpo]) return limpo === "image/jpg" ? "image/jpeg" : limpo;
  const extensao = nome.toLowerCase().split(".").pop() ?? "";
  if (extensao === "jpg" || extensao === "jpeg") return "image/jpeg";
  if (extensao === "png") return "image/png";
  if (extensao === "webp") return "image/webp";
  if (extensao === "pdf") return "application/pdf";
  return null;
}

export function extensaoDoMime(mime: string): string | null {
  return MIMES[mime] ?? null;
}

export function validarAnexo(
  arquivo: { mime: string; tamanho: number } | null,
  obrigatorio: boolean,
  existentes: number,
): string | null {
  if (!arquivo) {
    if (obrigatorio && existentes <= 0) {
      return "Para motivo ligado a atestado, anexe a foto ou o PDF. O lançamento não foi salvo.";
    }
    return null;
  }
  if (!MIMES[arquivo.mime]) return "Envie o atestado em JPG, PNG, WEBP ou PDF.";
  if (arquivo.tamanho <= 0) return "O arquivo do atestado está vazio.";
  if (arquivo.tamanho > MAX_ANEXO_BYTES) return "O atestado deve ter no máximo 8 MB.";
  return null;
}

export function validarLancamento(
  entrada: EntradaLancamento,
): { ok: true; valor: LancamentoValido } | { ok: false; erros: ErrosLancamento } {
  const erros: ErrosLancamento = {};
  const periodo = enumerarDias(entrada.dataInicial, entrada.dataFinal);
  let datas: string[] = [];
  if (!periodo.ok) {
    if (periodo.motivo === "ordem") erros.dataFinal = "A data final precisa ser igual ou posterior à data inicial.";
    else if (periodo.motivo === "longo") erros.dataFinal = "O período pode ter no máximo 62 dias.";
    else erros.dataInicial = "Informe datas válidas no formato DD/MM/AAAA.";
  } else {
    datas = periodo.dias;
  }

  const quantidade = datas.length;
  if (!Number.isInteger(entrada.valorDiaCentavos) || entrada.valorDiaCentavos <= 0) {
    erros.valorDia = "Informe um valor do dia maior que zero.";
  } else if (entrada.valorDiaCentavos > MAX_VALOR_DIA_CENTAVOS) {
    erros.valorDia = "O valor do dia passa de R$ 10.000,00. Confira o lançamento.";
  }

  let totalCentavos = 0;
  let totalJustificativa: string | null = null;
  if (!erros.valorDia && quantidade > 0) {
    const esperado = calcularTotal(quantidade, entrada.valorDiaCentavos);
    if (!entrada.ajustarTotal) {
      totalCentavos = esperado;
    } else if (entrada.totalCentavos == null || !Number.isInteger(entrada.totalCentavos) || entrada.totalCentavos <= 0) {
      erros.total = "Informe o total ajustado, maior que zero.";
    } else if (entrada.totalCentavos > MAX_TOTAL_CENTAVOS) {
      erros.total = "O total informado passa do limite permitido.";
    } else if (entrada.totalCentavos !== esperado) {
      const justificativa = entrada.totalJustificativa.trim();
      if (justificativa.length < MIN_JUSTIFICATIVA) {
        erros.totalJustificativa = "Para alterar o total calculado, escreva uma justificativa com pelo menos 15 caracteres.";
      } else {
        totalCentavos = entrada.totalCentavos;
        totalJustificativa = justificativa;
      }
    } else {
      totalCentavos = esperado;
    }
  }

  const posto = limparLinha(entrada.posto, 80);
  if (posto.length < 2) erros.posto = "Informe o posto.";

  const motivo = limparLinha(entrada.motivo, 80);
  if (!motivoPermitido(motivo)) erros.motivo = "Selecione o motivo da diária.";

  const nomeAusente = limparLinha(entrada.nomeAusente, 120);
  if (motivo && motivoPermitido(motivo) && motivoExigeAusente(motivo) && nomeAusente.length < 3) {
    erros.nomeAusente = "Informe o nome do funcionário ausente.";
  }

  const funcao = limparLinha(entrada.funcao, 80);
  if (funcao.length < 2) erros.funcao = "Informe a função.";

  const nomeDiarista = limparLinha(entrada.nomeDiarista, 120);
  if (nomeDiarista.length < 3) erros.nomeDiarista = "Informe o nome do diarista.";

  const cpf = apenasDigitos(entrada.cpf);
  if (!cpfValido(cpf)) erros.cpf = "CPF inválido. Confira os dígitos.";

  const banco = limparLinha(entrada.banco, 60);
  if (banco.length < 2) erros.banco = "Informe o banco.";

  const chavePix = entrada.chavePix.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (chavePix.length < 5 || chavePix.length > 140) erros.chavePix = "Informe a chave Pix.";

  if (!entrada.solicitanteId.trim()) erros.solicitanteId = "Selecione quem solicitou a diária.";

  const observacao = entrada.observacao.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (observacao.length > 500) erros.observacao = "A observação pode ter no máximo 500 caracteres.";

  let overrideJustificativa: string | null = null;
  if (entrada.quantidadeExatos > 0) {
    if (!entrada.podeOverride) {
      erros.duplicidade =
        "Duplicidade exata: este CPF já cobre o mesmo posto em uma destas datas. O lançamento foi bloqueado. Procure o Departamento Pessoal se a exceção for necessária.";
    } else {
      const justificativa = entrada.overrideJustificativa.trim();
      if (justificativa.length < MIN_JUSTIFICATIVA) {
        erros.overrideJustificativa =
          "Há duplicidade exata. Para autorizar, escreva uma justificativa com pelo menos 15 caracteres. A autorização fica registrada na auditoria.";
      } else {
        overrideJustificativa = justificativa;
      }
    }
  }

  if (Object.keys(erros).length > 0 || quantidade === 0) {
    return { ok: false, erros };
  }

  return {
    ok: true,
    valor: {
      dataInicial: entrada.dataInicial,
      dataFinal: entrada.dataFinal,
      datas,
      quantidade,
      valorDiaCentavos: entrada.valorDiaCentavos,
      totalCentavos,
      totalJustificativa,
      posto,
      motivo,
      nomeAusente: nomeAusente || null,
      funcao,
      nomeDiarista,
      cpf,
      banco,
      chavePix,
      solicitanteId: entrada.solicitanteId.trim(),
      observacao: observacao || null,
      overrideJustificativa,
      exigeAtestado: motivoExigeAtestado(motivo),
    },
  };
}
