import type { Prisma } from "@prisma/client";
import { situacaoAtestado, rotuloStatus } from "@/domain/catalog";
import { semAcento } from "@/domain/catalog";
import { apenasDigitos, formatarCpf } from "@/domain/cpf";
import {
  chaveMes,
  enumerarDias,
  fimDoDiaSP,
  formatarPeriodo,
  hojeSaoPaulo,
  inicioDoDiaSP,
  rotuloMes,
  rotuloPgto,
} from "@/domain/dates";
import { listarParesDuplicados, type Cobertura, type ParDuplicidade } from "@/domain/duplicates";
import { ratearCentavos } from "@/domain/money";
import { pode, podeVerDiaria } from "@/domain/permissions";
import type { UsuarioSessao } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { detectarDuplicidades } from "@/domain/duplicates";
import { coberturasEntre } from "./coberturas";

const includeLista = {
  pessoa: true,
  solicitante: { select: { nome: true } },
  pagoPor: { select: { nome: true } },
  _count: { select: { anexos: true } },
} satisfies Prisma.DiariaInclude;

export function filtroVisibilidade(usuario: UsuarioSessao): Prisma.DiariaWhereInput {
  if (pode(usuario.papel, "diaria.ver.todas")) return {};
  return { OR: [{ solicitanteId: usuario.id }, { criadoPorId: usuario.id }] };
}

export type LinhaPagamento = {
  id: string;
  diarista: string;
  cpf: string;
  banco: string;
  chavePix: string;
  posto: string;
  periodo: string;
  dataInicial: string;
  dataFinal: string;
  funcao: string;
  motivo: string;
  solicitante: string;
  quantidade: number;
  valorDiaCentavos: number;
  totalCentavos: number;
  status: string;
  statusLabel: string;
  rotuloPagamento: string | null;
  pagoPor: string | null;
  atestado: string;
  exigeAtestado: boolean;
};

type DiariaLinha = Prisma.DiariaGetPayload<{ include: typeof includeLista }>;

export function mapearLinha(diaria: DiariaLinha): LinhaPagamento {
  return {
    id: diaria.id,
    diarista: diaria.pessoa.nome,
    cpf: diaria.pessoa.cpf ? formatarCpf(diaria.pessoa.cpf) : "",
    banco: diaria.pessoa.banco,
    chavePix: diaria.pessoa.chavePix,
    posto: diaria.posto,
    periodo: formatarPeriodo(diaria.dataInicial, diaria.dataFinal),
    dataInicial: diaria.dataInicial,
    dataFinal: diaria.dataFinal,
    funcao: diaria.funcao,
    motivo: diaria.motivo,
    solicitante: diaria.solicitante.nome,
    quantidade: diaria.quantidade,
    valorDiaCentavos: diaria.valorDiaCentavos,
    totalCentavos: diaria.totalCentavos,
    status: diaria.status,
    statusLabel: rotuloStatus(diaria.status),
    rotuloPagamento: diaria.dataPagamento ? rotuloPgto(diaria.dataPagamento) : null,
    pagoPor: diaria.pagoPor?.nome ?? null,
    atestado: situacaoAtestado(diaria.motivo, diaria.atestadoValidade, diaria._count.anexos),
    exigeAtestado: diaria.exigeAtestado,
  };
}

export async function listarSupervisores() {
  return prisma.user.findMany({
    where: { papel: "SUPERVISOR", ativo: true },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });
}

export async function listarPostos() {
  const linhas = await prisma.diaria.findMany({ distinct: ["posto"], select: { posto: true }, orderBy: { posto: "asc" } });
  return linhas.map((linha) => linha.posto);
}

export type FiltroDiarias = {
  q?: string;
  status?: string;
  de?: string;
  ate?: string;
  posto?: string;
  pagina?: number;
  limite?: number;
};

export async function listarDiarias(usuario: UsuarioSessao, filtro: FiltroDiarias) {
  const and: Prisma.DiariaWhereInput[] = [filtroVisibilidade(usuario)];
  if (filtro.status) and.push({ status: filtro.status });
  if (filtro.de) and.push({ dataFinal: { gte: filtro.de } });
  if (filtro.ate) and.push({ dataInicial: { lte: filtro.ate } });
  if (filtro.posto) and.push({ posto: filtro.posto });
  const q = filtro.q?.trim();
  if (q) {
    const digitos = apenasDigitos(q);
    and.push({
      OR: [
        { posto: { contains: q } },
        { motivo: { contains: q } },
        { funcao: { contains: q } },
        { nomeAusente: { contains: q } },
        { pessoa: { nome: { contains: q } } },
        { solicitante: { nome: { contains: q } } },
        ...(digitos.length >= 3 ? [{ pessoa: { cpf: { contains: digitos } } }] : []),
      ],
    });
  }
  const where = { AND: and };
  const porPagina = Math.min(5000, Math.max(1, filtro.limite ?? 12));
  const pagina = Math.max(1, filtro.pagina ?? 1);
  const total = await prisma.diaria.count({ where });
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const itens = await prisma.diaria.findMany({
    where,
    include: includeLista,
    orderBy: [{ dataInicial: "desc" }, { createdAt: "desc" }],
    skip: (Math.min(pagina, paginas) - 1) * porPagina,
    take: porPagina,
  });
  return { itens: itens.map(mapearLinha), total, paginas, pagina: Math.min(pagina, paginas) };
}

export async function obterDiaria(usuario: UsuarioSessao, id: string) {
  const diaria = await prisma.diaria.findUnique({
    where: { id },
    include: {
      pessoa: true,
      ausente: true,
      solicitante: { select: { id: true, nome: true } },
      criadoPor: { select: { id: true, nome: true } },
      pagoPor: { select: { nome: true } },
      overridePor: { select: { nome: true } },
      dias: { orderBy: { data: "asc" } },
      anexos: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          nomeOriginal: true,
          mimeType: true,
          createdAt: true,
          enviadoPor: { select: { nome: true } },
        },
      },
    },
  });
  if (!diaria || !podeVerDiaria(usuario.papel, usuario.id, diaria)) return null;
  const coberturas = await coberturasEntre(diaria.dataInicial, diaria.dataFinal);
  const conflitos = detectarDuplicidades(
    { diariaId: diaria.id, cpf: diaria.pessoa.cpf ?? "", posto: diaria.posto, datas: diaria.dias.map((dia) => dia.data) },
    coberturas,
  );
  const auditoria = await prisma.auditLog.findMany({
    where: { entidade: "Diaria", entidadeId: id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { actor: { select: { nome: true } } },
  });
  return { diaria, conflitos, auditoria };
}

export async function buscarPagamentos(
  usuario: UsuarioSessao,
  filtro: { de?: string; ate?: string; status?: string },
) {
  if (!pode(usuario.papel, "relatorio.pagamento")) return [];
  const and: Prisma.DiariaWhereInput[] = [filtroVisibilidade(usuario)];
  and.push(filtro.status ? { status: filtro.status } : { status: { in: ["A_PAGAR", "PAGA"] } });
  if (filtro.de) and.push({ dataFinal: { gte: filtro.de } });
  if (filtro.ate) and.push({ dataInicial: { lte: filtro.ate } });
  const itens = await prisma.diaria.findMany({
    where: { AND: and },
    include: includeLista,
    orderBy: [{ dataInicial: "asc" }, { pessoa: { nome: "asc" } }],
  });
  return itens.map(mapearLinha);
}

export async function listarAtestados(
  usuario: UsuarioSessao,
  filtro: { de?: string; ate?: string; validade?: string; anexo?: string },
) {
  const and: Prisma.DiariaWhereInput[] = [filtroVisibilidade(usuario), { exigeAtestado: true }, { status: { notIn: ["CANCELADA", "RECUSADA"] } }];
  if (filtro.de) and.push({ dataFinal: { gte: filtro.de } });
  if (filtro.ate) and.push({ dataInicial: { lte: filtro.ate } });
  if (filtro.validade) and.push({ atestadoValidade: filtro.validade });
  if (filtro.anexo === "sem") and.push({ anexos: { none: {} } });
  if (filtro.anexo === "com") and.push({ anexos: { some: {} } });
  return prisma.diaria.findMany({
    where: { AND: and },
    include: {
      pessoa: true,
      solicitante: { select: { nome: true } },
      anexos: {
        orderBy: { createdAt: "desc" },
        select: { id: true, mimeType: true, nomeOriginal: true },
      },
    },
    orderBy: [{ atestadoValidade: "asc" }, { dataInicial: "desc" }],
  });
}

export type ParVisivel = ParDuplicidade & { podeAbrirA: boolean; podeAbrirB: boolean };

export async function listarDuplicidades(usuario: UsuarioSessao): Promise<ParVisivel[]> {
  const diarias = await prisma.diaria.findMany({
    where: { status: { notIn: ["CANCELADA", "RECUSADA"] } },
    include: { pessoa: true, dias: true },
  });
  const coberturas: Cobertura[] = diarias.map((diaria) => ({
    diariaId: diaria.id,
    cpf: diaria.pessoa.cpf ?? "",
    posto: diaria.posto,
    pessoaNome: diaria.pessoa.nome,
    datas: diaria.dias.map((dia) => dia.data),
    status: diaria.status,
    override: Boolean(diaria.overrideJustificativa),
  }));
  const porId = new Map(diarias.map((diaria) => [diaria.id, diaria]));
  return listarParesDuplicados(coberturas).flatMap((par) => {
    const a = porId.get(par.diariaA);
    const b = porId.get(par.diariaB);
    if (!a || !b) return [];
    const podeAbrirA = podeVerDiaria(usuario.papel, usuario.id, a);
    const podeAbrirB = podeVerDiaria(usuario.papel, usuario.id, b);
    if (!pode(usuario.papel, "diaria.ver.todas") && !podeAbrirA && !podeAbrirB) return [];
    return [{ ...par, podeAbrirA, podeAbrirB }];
  });
}

export async function listarPessoas(q: string) {
  const pessoas = await prisma.pessoa.findMany({
    orderBy: { nome: "asc" },
    include: { _count: { select: { diarias: true, ausencias: true } } },
  });
  const termo = semAcento(q.trim());
  const digitos = apenasDigitos(q);
  if (!termo && !digitos) return pessoas;
  return pessoas.filter((pessoa) => {
    const nome = semAcento(pessoa.nome).includes(termo);
    const cpf = digitos.length >= 3 && (pessoa.cpf ?? "").includes(digitos);
    return nome || cpf;
  });
}

export async function buscarPessoaPorCpf(cpf: string) {
  const digitos = apenasDigitos(cpf);
  if (digitos.length !== 11) return null;
  return prisma.pessoa.findUnique({ where: { cpf: digitos } });
}

export async function buscarPessoasPorNome(q: string) {
  const termo = semAcento(q.trim());
  if (termo.length < 2) return [];
  const pessoas = await prisma.pessoa.findMany({
    where: { tipo: "DIARISTA", ativo: true },
    orderBy: { nome: "asc" },
    take: 40,
  });
  return pessoas.filter((pessoa) => semAcento(pessoa.nome).includes(termo)).slice(0, 8);
}

export async function obterPessoa(usuario: UsuarioSessao, id: string) {
  const pessoa = await prisma.pessoa.findUnique({
    where: { id },
    include: {
      diarias: {
        include: { solicitante: { select: { nome: true } }, pagoPor: { select: { nome: true } } },
        orderBy: { dataInicial: "desc" },
      },
      ausencias: {
        include: { pessoa: true, solicitante: { select: { nome: true } } },
        orderBy: { dataInicial: "desc" },
      },
    },
  });
  if (!pessoa) return null;
  const completa = pode(usuario.papel, "pessoa.ver.completa");
  const diarias = pessoa.diarias.filter((item) => completa || podeVerDiaria(usuario.papel, usuario.id, item));
  const ausencias = pessoa.ausencias.filter((item) => completa || podeVerDiaria(usuario.papel, usuario.id, item));
  const soma = (status?: string) =>
    diarias
      .filter((item) => (status ? item.status === status : item.status !== "CANCELADA" && item.status !== "RECUSADA"))
      .reduce((total, item) => total + item.totalCentavos, 0);
  return {
    pessoa,
    diarias,
    ausencias,
    completa,
    totais: { pago: soma("PAGA"), aPagar: soma("A_PAGAR"), geral: soma() },
  };
}

export async function listarAuditoria(q: string) {
  const termo = q.trim();
  return prisma.auditLog.findMany({
    where: termo
      ? {
          OR: [
            { acao: { contains: termo } },
            { detalhes: { contains: termo } },
            { entidadeId: { contains: termo } },
            { actor: { nome: { contains: termo } } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 150,
    include: { actor: { select: { nome: true, papel: true } } },
  });
}

export async function montarPainel(usuario: UsuarioSessao, de: string, ate: string) {
  const visivel = filtroVisibilidade(usuario);
  const diarias = await prisma.diaria.findMany({
    where: {
      AND: [visivel, { status: { notIn: ["CANCELADA", "RECUSADA"] } }, { dataFinal: { gte: de } }, { dataInicial: { lte: ate } }],
    },
    include: { solicitante: { select: { id: true, nome: true } }, dias: true },
  });

  let pago = 0;
  let aPagar = 0;
  let pendente = 0;
  const porDia = new Map<string, { pago: number; aPagar: number; pendente: number; coberturas: number }>();
  const porPosto = new Map<string, number>();
  const porMotivo = new Map<string, number>();
  const porMes = new Map<string, number>();
  const porSolicitante = new Map<string, { nome: string; quantidade: number; valor: number }>();

  for (const diaria of diarias) {
    const dias = [...diaria.dias].sort((a, b) => a.data.localeCompare(b.data));
    const partes = dias.length > 0 ? ratearCentavos(diaria.totalCentavos, dias.length) : [];
    let noPeriodo = 0;
    dias.forEach((dia, indice) => {
      if (dia.data < de || dia.data > ate) return;
      const valor = partes[indice] ?? 0;
      noPeriodo += valor;
      const celula = porDia.get(dia.data) ?? { pago: 0, aPagar: 0, pendente: 0, coberturas: 0 };
      celula.coberturas += 1;
      if (diaria.status === "PAGA") celula.pago += valor;
      else if (diaria.status === "A_PAGAR") celula.aPagar += valor;
      else celula.pendente += valor;
      porDia.set(dia.data, celula);
      const mes = chaveMes(dia.data);
      porMes.set(mes, (porMes.get(mes) ?? 0) + valor);
    });
    if (diaria.status === "PAGA") pago += noPeriodo;
    else if (diaria.status === "A_PAGAR") aPagar += noPeriodo;
    else pendente += noPeriodo;
    porPosto.set(diaria.posto, (porPosto.get(diaria.posto) ?? 0) + noPeriodo);
    porMotivo.set(diaria.motivo, (porMotivo.get(diaria.motivo) ?? 0) + noPeriodo);
    const atual = porSolicitante.get(diaria.solicitanteId) ?? { nome: diaria.solicitante.nome, quantidade: 0, valor: 0 };
    atual.quantidade += 1;
    atual.valor += noPeriodo;
    porSolicitante.set(diaria.solicitanteId, atual);
  }

  const periodo = enumerarDias(de, ate);
  const serie = (periodo.ok ? periodo.dias : [...porDia.keys()].sort()).map((data) => ({
    data,
    ...(porDia.get(data) ?? { pago: 0, aPagar: 0, pendente: 0, coberturas: 0 }),
  }));

  const criadas = await prisma.diaria.findMany({
    where: {
      AND: [visivel, { status: { not: "CANCELADA" } }, { createdAt: { gte: inicioDoDiaSP(de), lte: fimDoDiaSP(ate) } }],
    },
    select: { createdAt: true },
  });
  const lancadasMapa = new Map<string, number>();
  for (const item of criadas) {
    const dia = hojeSaoPaulo(item.createdAt);
    lancadasMapa.set(dia, (lancadasMapa.get(dia) ?? 0) + 1);
  }

  const fila = await prisma.diaria.aggregate({
    where: { AND: [visivel, { status: "A_PAGAR" }] },
    _sum: { totalCentavos: true },
    _count: true,
  });

  const recentes = await prisma.diaria.findMany({
    where: visivel,
    include: includeLista,
    orderBy: { createdAt: "desc" },
    take: 6,
  });

  const ordenar = (mapa: Map<string, number>) =>
    [...mapa.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

  return {
    pago,
    aPagar,
    pendente,
    total: pago + aPagar + pendente,
    quantidade: diarias.length,
    serie,
    postos: ordenar(porPosto),
    motivos: ordenar(porMotivo),
    meses: [...porMes.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([chave, value]) => ({ label: rotuloMes(chave), value })),
    ranking: [...porSolicitante.values()].sort((a, b) => b.quantidade - a.quantidade || b.valor - a.valor).slice(0, 8),
    lancadas: [...lancadasMapa.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([data, quantidade]) => ({ data, quantidade })),
    fila: { quantidade: fila._count, totalCentavos: fila._sum.totalCentavos ?? 0 },
    recentes: recentes.map(mapearLinha),
  };
}
