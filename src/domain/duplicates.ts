import { apenasDigitos } from "./cpf";
import { formatarDataBR, formatarPeriodo } from "./dates";

export type TipoConflito = "EXATO" | "MESMA_PESSOA_OUTRO_POSTO" | "MESMO_POSTO_OUTRA_PESSOA";

export const ROTULO_CONFLITO: Record<TipoConflito, string> = {
  EXATO: "Duplicidade exata",
  MESMA_PESSOA_OUTRO_POSTO: "Mesma pessoa em outro posto",
  MESMO_POSTO_OUTRA_PESSOA: "Mesmo posto com outra pessoa",
};

const STATUS_FORA = new Set(["CANCELADA", "RECUSADA"]);

export type Cobertura = {
  diariaId: string;
  cpf: string;
  posto: string;
  pessoaNome: string;
  datas: string[];
  dataInicial?: string;
  dataFinal?: string;
  status: string;
  override?: boolean;
};

export type Conflito = {
  tipo: TipoConflito;
  diariaId: string;
  data: string;
  posto: string;
  cpf: string;
  pessoaNome: string;
  periodo: string;
  mensagem: string;
};

export type ParDuplicidade = {
  tipo: TipoConflito;
  diariaA: string;
  diariaB: string;
  datas: string[];
  postoA: string;
  postoB: string;
  nomeA: string;
  nomeB: string;
  cpfA: string;
  cpfB: string;
  override: boolean;
};

export function normalizarPosto(posto: string): string {
  return posto.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

function mesmoCpf(a: string, b: string): boolean {
  const esquerda = apenasDigitos(a);
  const direita = apenasDigitos(b);
  return esquerda.length === 11 && esquerda === direita;
}

function mensagem(tipo: TipoConflito, nome: string, posto: string, data: string, periodo: string): string {
  const dia = formatarDataBR(data);
  const referencia = periodo === dia ? "" : ` Lançamento de ${periodo}.`;
  if (tipo === "EXATO") {
    return `Duplicidade exata: ${nome} já cobre o posto ${posto} em ${dia}.${referencia}`;
  }
  if (tipo === "MESMA_PESSOA_OUTRO_POSTO") {
    return `A mesma pessoa já está no posto ${posto} em ${dia} (${nome}).${referencia}`;
  }
  return `O posto ${posto} já está coberto por ${nome} em ${dia}.${referencia}`;
}

export function detectarDuplicidades(
  candidato: { diariaId?: string; cpf: string; posto: string; datas: string[] },
  existentes: Cobertura[],
): { exatos: Conflito[]; alertas: Conflito[] } {
  const exatos: Conflito[] = [];
  const alertas: Conflito[] = [];
  const datas = new Set(candidato.datas);
  const postoCandidato = normalizarPosto(candidato.posto);

  for (const item of existentes) {
    if (candidato.diariaId && item.diariaId === candidato.diariaId) continue;
    if (STATUS_FORA.has(item.status)) continue;
    const mesmoPosto = normalizarPosto(item.posto) === postoCandidato;
    const mesmaPessoa = mesmoCpf(item.cpf, candidato.cpf);
    if (!mesmoPosto && !mesmaPessoa) continue;

    const ordenadas = [...item.datas].sort();
    const inicioPeriodo = item.dataInicial ?? ordenadas[0] ?? "";
    const fimPeriodo = item.dataFinal ?? ordenadas[ordenadas.length - 1] ?? "";
    const periodo = inicioPeriodo && fimPeriodo ? formatarPeriodo(inicioPeriodo, fimPeriodo) : "";
    for (const data of item.datas) {
      if (!datas.has(data)) continue;
      const tipo: TipoConflito =
        mesmaPessoa && mesmoPosto ? "EXATO" : mesmaPessoa ? "MESMA_PESSOA_OUTRO_POSTO" : "MESMO_POSTO_OUTRA_PESSOA";
      const conflito: Conflito = {
        tipo,
        diariaId: item.diariaId,
        data,
        posto: item.posto,
        cpf: item.cpf,
        pessoaNome: item.pessoaNome,
        periodo,
        mensagem: mensagem(tipo, item.pessoaNome, item.posto, data, periodo),
      };
      if (tipo === "EXATO") exatos.push(conflito);
      else alertas.push(conflito);
    }
  }

  return { exatos, alertas };
}

export function listarParesDuplicados(itens: Cobertura[]): ParDuplicidade[] {
  const ativos = itens.filter((item) => !STATUS_FORA.has(item.status));
  const pares: ParDuplicidade[] = [];

  for (let i = 0; i < ativos.length; i += 1) {
    for (let j = i + 1; j < ativos.length; j += 1) {
      const a = ativos[i];
      const b = ativos[j];
      const diasB = new Set(b.datas);
      const datas = a.datas.filter((data) => diasB.has(data)).sort();
      if (datas.length === 0) continue;
      const mesmaPessoa = mesmoCpf(a.cpf, b.cpf);
      const mesmoPosto = normalizarPosto(a.posto) === normalizarPosto(b.posto);
      if (!mesmaPessoa && !mesmoPosto) continue;
      const tipo: TipoConflito =
        mesmaPessoa && mesmoPosto ? "EXATO" : mesmaPessoa ? "MESMA_PESSOA_OUTRO_POSTO" : "MESMO_POSTO_OUTRA_PESSOA";
      pares.push({
        tipo,
        diariaA: a.diariaId,
        diariaB: b.diariaId,
        datas,
        postoA: a.posto,
        postoB: b.posto,
        nomeA: a.pessoaNome,
        nomeB: b.pessoaNome,
        cpfA: a.cpf,
        cpfB: b.cpf,
        override: Boolean(a.override || b.override),
      });
    }
  }

  const ordem: Record<TipoConflito, number> = { EXATO: 0, MESMA_PESSOA_OUTRO_POSTO: 1, MESMO_POSTO_OUTRA_PESSOA: 2 };
  return pares.sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || a.datas[0].localeCompare(b.datas[0]));
}
