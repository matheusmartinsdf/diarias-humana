import { motivoExigeAtestado } from "@/domain/catalog";
import { hojeSaoPaulo, interpretarData, rotuloPgto } from "@/domain/dates";
import { resolverMime, validarAnexo } from "@/domain/lancamento";
import {
  pode,
  podeAnexar,
  podeEstornar,
  podeMarcarPaga,
  podeVerDiaria,
} from "@/domain/permissions";
import type { UsuarioSessao } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { registrar } from "./audit";
import type { ArquivoRecebido } from "./gravar";
import { removerUpload, salvarUpload } from "./uploads";

export type ResultadoOperacao = { ok: true; mensagem: string } | { ok: false; mensagem: string };

async function carregar(id: string) {
  return prisma.diaria.findUnique({
    where: { id },
    include: { pessoa: true, _count: { select: { anexos: true } } },
  });
}

export async function aprovarDiaria(usuario: UsuarioSessao, id: string): Promise<ResultadoOperacao> {
  const diaria = await carregar(id);
  if (!diaria || !podeVerDiaria(usuario.papel, usuario.id, diaria)) {
    return { ok: false, mensagem: "Lançamento não encontrado." };
  }
  if (!pode(usuario.papel, "diaria.aprovar")) return { ok: false, mensagem: "Sem permissão para aprovar." };
  if (diaria.status !== "PENDENTE_REVISAO") {
    return { ok: false, mensagem: "Só uma diária pendente de revisão pode ser aprovada." };
  }
  if (diaria.exigeAtestado && diaria._count.anexos === 0) {
    return { ok: false, mensagem: "Anexe a foto ou o PDF do atestado antes de aprovar." };
  }
  await prisma.$transaction(async (tx) => {
    await tx.diaria.update({ where: { id }, data: { status: "A_PAGAR" } });
    await registrar(tx, usuario.id, "APROVAR_DIARIA", "Diaria", id, {
      resumo: `Aprovou a diária de ${diaria.pessoa.nome} para pagamento.`,
    });
  });
  return { ok: true, mensagem: "Diária aprovada e enviada para pagamento." };
}

export async function recusarDiaria(usuario: UsuarioSessao, id: string, motivo: string): Promise<ResultadoOperacao> {
  const diaria = await carregar(id);
  if (!diaria || !podeVerDiaria(usuario.papel, usuario.id, diaria)) {
    return { ok: false, mensagem: "Lançamento não encontrado." };
  }
  if (!pode(usuario.papel, "diaria.recusar")) return { ok: false, mensagem: "Sem permissão para recusar." };
  if (diaria.status !== "PENDENTE_REVISAO" && diaria.status !== "A_PAGAR") {
    return { ok: false, mensagem: "Este lançamento não pode mais ser recusado." };
  }
  const texto = motivo.trim();
  if (texto.length < 5) return { ok: false, mensagem: "Escreva o motivo da recusa." };
  await prisma.$transaction(async (tx) => {
    await tx.diaria.update({ where: { id }, data: { status: "RECUSADA", observacao: texto } });
    await registrar(tx, usuario.id, "RECUSAR_DIARIA", "Diaria", id, { resumo: `Recusou a diária: ${texto}` });
  });
  return { ok: true, mensagem: "Diária recusada." };
}

export async function cancelarDiaria(usuario: UsuarioSessao, id: string, motivo: string): Promise<ResultadoOperacao> {
  const diaria = await carregar(id);
  if (!diaria || !podeVerDiaria(usuario.papel, usuario.id, diaria)) {
    return { ok: false, mensagem: "Lançamento não encontrado." };
  }
  if (!pode(usuario.papel, "diaria.cancelar")) return { ok: false, mensagem: "Sem permissão para cancelar." };
  if (diaria.status === "PAGA" || diaria.status === "CANCELADA") {
    return { ok: false, mensagem: "Diária paga não é cancelada por aqui. Use o estorno se a baixa foi indevida." };
  }
  const texto = motivo.trim();
  if (texto.length < 5) return { ok: false, mensagem: "Escreva o motivo do cancelamento." };
  await prisma.$transaction(async (tx) => {
    await tx.diaria.update({ where: { id }, data: { status: "CANCELADA", observacao: texto } });
    await registrar(tx, usuario.id, "CANCELAR_DIARIA", "Diaria", id, { resumo: `Cancelou a diária: ${texto}` });
  });
  return { ok: true, mensagem: "Diária cancelada." };
}

export async function marcarPagas(usuario: UsuarioSessao, ids: string[], dataTexto: string): Promise<ResultadoOperacao> {
  if (!pode(usuario.papel, "diaria.pagar")) return { ok: false, mensagem: "Sem permissão para registrar pagamento." };
  const data = interpretarData(dataTexto);
  if (!data) return { ok: false, mensagem: "Informe a data do pagamento." };
  if (data > hojeSaoPaulo()) return { ok: false, mensagem: "A data de pagamento não pode ser futura." };
  const unicos = [...new Set(ids.map((id) => id.trim()).filter(Boolean))].slice(0, 200);
  const diarias = await prisma.diaria.findMany({
    where: { id: { in: unicos }, status: "A_PAGAR" },
    include: { pessoa: true },
  });
  if (diarias.length === 0) return { ok: false, mensagem: "Nenhuma diária a pagar foi selecionada." };
  const rotulo = rotuloPgto(data);
  await prisma.$transaction(async (tx) => {
    for (const diaria of diarias) {
      await tx.diaria.update({
        where: { id: diaria.id },
        data: { status: "PAGA", dataPagamento: data, pagoPorId: usuario.id, pagoEm: new Date() },
      });
      await registrar(tx, usuario.id, "PAGAR_DIARIA", "Diaria", diaria.id, {
        resumo: `Registrou ${rotulo} de ${diaria.pessoa.nome}.`,
        dataPagamento: data,
        rotulo,
        baixadoPor: usuario.nome,
      });
    }
  });
  const quantidade = diarias.length === 1 ? "1 diária marcada" : `${diarias.length} diárias marcadas`;
  return { ok: true, mensagem: `${quantidade} como paga: ${rotulo}. Baixa registrada por ${usuario.nome}.` };
}

export async function estornarPagamento(usuario: UsuarioSessao, id: string): Promise<ResultadoOperacao> {
  const diaria = await carregar(id);
  if (!diaria || !podeVerDiaria(usuario.papel, usuario.id, diaria)) {
    return { ok: false, mensagem: "Lançamento não encontrado." };
  }
  if (!podeEstornar(usuario.papel, diaria.status)) {
    return { ok: false, mensagem: "Sem permissão para desfazer esta baixa." };
  }
  await prisma.$transaction(async (tx) => {
    await tx.diaria.update({
      where: { id },
      data: { status: "A_PAGAR", dataPagamento: null, pagoPorId: null, pagoEm: null },
    });
    await registrar(tx, usuario.id, "ESTORNAR_PAGAMENTO", "Diaria", id, {
      resumo: `Desfez o pagamento de ${diaria.pessoa.nome} e devolveu a diária para a fila.`,
    });
  });
  return { ok: true, mensagem: "Pagamento desfeito. A diária voltou para a fila a pagar." };
}

export async function revisarAtestado(
  usuario: UsuarioSessao,
  id: string,
  validade: string,
  notas: string,
): Promise<ResultadoOperacao> {
  const diaria = await carregar(id);
  if (!diaria || !podeVerDiaria(usuario.papel, usuario.id, diaria)) {
    return { ok: false, mensagem: "Lançamento não encontrado." };
  }
  if (!pode(usuario.papel, "atestado.revisar")) return { ok: false, mensagem: "Sem permissão para revisar atestado." };
  if (!diaria.exigeAtestado && !motivoExigeAtestado(diaria.motivo)) {
    return { ok: false, mensagem: "Este lançamento não exige atestado." };
  }
  if (!["PENDENTE", "VALIDO", "INVALIDO"].includes(validade)) {
    return { ok: false, mensagem: "Escolha pendente, válido ou inválido." };
  }
  const texto = notas.trim();
  if (texto.length > 500) return { ok: false, mensagem: "As notas podem ter no máximo 500 caracteres." };
  await prisma.$transaction(async (tx) => {
    await tx.diaria.update({ where: { id }, data: { atestadoValidade: validade, atestadoNotas: texto || null } });
    await registrar(tx, usuario.id, "REVISAR_ATESTADO", "Diaria", id, {
      resumo: `Marcou o atestado de ${diaria.pessoa.nome} como ${validade === "VALIDO" ? "válido" : validade === "INVALIDO" ? "inválido" : "pendente"}.`,
      notas: texto,
    });
  });
  return { ok: true, mensagem: "Revisão do atestado registrada." };
}

export async function anexarAtestado(
  usuario: UsuarioSessao,
  id: string,
  arquivo: ArquivoRecebido | null,
): Promise<ResultadoOperacao> {
  const diaria = await carregar(id);
  if (!diaria || !podeVerDiaria(usuario.papel, usuario.id, diaria)) {
    return { ok: false, mensagem: "Lançamento não encontrado." };
  }
  const propria = diaria.solicitanteId === usuario.id || diaria.criadoPorId === usuario.id;
  if (!podeAnexar(usuario.papel, diaria.status, propria)) {
    return { ok: false, mensagem: "Sem permissão para anexar neste lançamento." };
  }
  if (!arquivo) return { ok: false, mensagem: "Selecione a foto ou o PDF do atestado." };
  const mime = resolverMime(arquivo.tipo, arquivo.nomeOriginal);
  const erro = validarAnexo({ mime: mime ?? "", tamanho: arquivo.tamanho }, false, 1);
  if (erro || !mime) return { ok: false, mensagem: erro ?? "Envie o atestado em JPG, PNG, WEBP ou PDF." };
  const salvo = await salvarUpload(arquivo.buffer, mime);
  try {
    await prisma.$transaction(async (tx) => {
      await tx.anexo.create({
        data: {
          diariaId: id,
          nomeOriginal: arquivo.nomeOriginal.slice(0, 180) || "atestado",
          arquivo: salvo,
          mimeType: mime,
          tamanho: arquivo.tamanho,
          conteudo: new Uint8Array(arquivo.buffer),
          enviadoPorId: usuario.id,
        },
      });
      if (diaria.exigeAtestado && diaria.atestadoValidade === "NAO_APLICA") {
        await tx.diaria.update({ where: { id }, data: { atestadoValidade: "PENDENTE" } });
      }
      await registrar(tx, usuario.id, "ANEXAR_ATESTADO", "Diaria", id, {
        resumo: `Anexou atestado em ${diaria.pessoa.nome}.`,
      });
    });
  } catch (erro) {
    await removerUpload(salvo);
    console.error(erro);
    return { ok: false, mensagem: "Não foi possível guardar o anexo." };
  }
  return { ok: true, mensagem: "Atestado anexado." };
}

export function podeBaixar(usuario: UsuarioSessao, status: string): boolean {
  return podeMarcarPaga(usuario.papel, status);
}
