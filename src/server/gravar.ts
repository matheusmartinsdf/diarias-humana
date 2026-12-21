import type { Conflito } from "@/domain/duplicates";
import { detectarDuplicidades } from "@/domain/duplicates";
import { enumerarDias, interpretarData } from "@/domain/dates";
import { motivoExigeAtestado, motivoPermitido } from "@/domain/catalog";
import { resolverMime, validarAnexo, validarLancamento } from "@/domain/lancamento";
import { parseReais } from "@/domain/money";
import { pode, podeEditarDiaria, solicitanteEfetivo, statusInicial } from "@/domain/permissions";
import type { UsuarioSessao } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { registrar } from "./audit";
import { coberturasEntre } from "./coberturas";
import { removerUpload, salvarUpload } from "./uploads";

export type DadosFormulario = {
  id?: string;
  dataInicial: string;
  dataFinal: string;
  valorDia: string;
  ajustarTotal: boolean;
  total: string;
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
};

export type ArquivoRecebido = {
  buffer: Buffer;
  nomeOriginal: string;
  tipo: string;
  tamanho: number;
};

export type ResultadoGravar =
  | { ok: true; id: string; mensagem: string }
  | { ok: false; erros: Record<string, string>; conflitos: Conflito[] };

export async function gravarDiaria(
  usuario: UsuarioSessao,
  dados: DadosFormulario,
  arquivo: ArquivoRecebido | null,
): Promise<ResultadoGravar> {
  const existente = dados.id
    ? await prisma.diaria.findUnique({
        where: { id: dados.id },
        include: { _count: { select: { anexos: true } } },
      })
    : null;

  if (dados.id && !existente) {
    return { ok: false, erros: { formulario: "Lançamento não encontrado." }, conflitos: [] };
  }
  if (existente && !podeEditarDiaria(usuario.papel, usuario.id, existente)) {
    return { ok: false, erros: { formulario: "Você não pode alterar este lançamento." }, conflitos: [] };
  }
  if (!existente && !pode(usuario.papel, "diaria.criar")) {
    return { ok: false, erros: { formulario: "Você não pode lançar diárias." }, conflitos: [] };
  }

  const dataInicial = interpretarData(dados.dataInicial) ?? "";
  const dataFinal = interpretarData(dados.dataFinal) ?? "";
  const solicitanteId = solicitanteEfetivo(usuario.papel, usuario.id, dados.solicitanteId);
  const periodo = dataInicial && dataFinal ? enumerarDias(dataInicial, dataFinal) : null;
  const coberturas = periodo?.ok ? await coberturasEntre(dataInicial, dataFinal) : [];
  const deteccao =
    periodo?.ok
      ? detectarDuplicidades(
          { diariaId: existente?.id, cpf: dados.cpf, posto: dados.posto, datas: periodo.dias },
          coberturas,
        )
      : { exatos: [], alertas: [] };
  const conflitos = [...deteccao.exatos, ...deteccao.alertas];

  const validado = validarLancamento({
    dataInicial,
    dataFinal,
    valorDiaCentavos: parseReais(dados.valorDia) ?? 0,
    ajustarTotal: dados.ajustarTotal,
    totalCentavos: dados.ajustarTotal ? parseReais(dados.total) : null,
    totalJustificativa: dados.totalJustificativa,
    posto: dados.posto,
    motivo: dados.motivo,
    nomeAusente: dados.nomeAusente,
    funcao: dados.funcao,
    nomeDiarista: dados.nomeDiarista,
    cpf: dados.cpf,
    banco: dados.banco,
    chavePix: dados.chavePix,
    solicitanteId,
    observacao: dados.observacao,
    overrideJustificativa: dados.overrideJustificativa,
    quantidadeExatos: deteccao.exatos.length,
    podeOverride: pode(usuario.papel, "diaria.override"),
  });

  const erros: Record<string, string> = validado.ok ? {} : { ...validado.erros };
  const mime = arquivo ? resolverMime(arquivo.tipo, arquivo.nomeOriginal) : null;
  const exigeAtestado = motivoPermitido(dados.motivo.trim()) && motivoExigeAtestado(dados.motivo.trim());
  const erroAnexo = validarAnexo(
    arquivo ? { mime: mime ?? "", tamanho: arquivo.tamanho } : null,
    exigeAtestado,
    existente?._count.anexos ?? 0,
  );
  if (erroAnexo) erros.atestado = erroAnexo;

  const solicitante = solicitanteId
    ? await prisma.user.findFirst({ where: { id: solicitanteId, papel: "SUPERVISOR", ativo: true } })
    : null;
  if (!solicitante) erros.solicitanteId = "Selecione um supervisor ativo.";

  if (!validado.ok || Object.keys(erros).length > 0) {
    return { ok: false, erros, conflitos };
  }

  const valor = validado.valor;
  let arquivoSalvo: string | null = null;
  if (arquivo && mime) {
    arquivoSalvo = await salvarUpload(arquivo.buffer, mime);
  }

  try {
    const salvaId = await prisma.$transaction(async (tx) => {
      let pessoa = await tx.pessoa.findUnique({ where: { cpf: valor.cpf } });
      if (!pessoa) {
        pessoa = await tx.pessoa.create({
          data: {
            nome: valor.nomeDiarista,
            cpf: valor.cpf,
            banco: valor.banco,
            chavePix: valor.chavePix,
            tipo: "DIARISTA",
          },
        });
        await registrar(tx, usuario.id, "CRIAR_PESSOA", "Pessoa", pessoa.id, {
          resumo: `Cadastrou o diarista ${pessoa.nome}.`,
        });
      } else if (pessoa.nome !== valor.nomeDiarista || pessoa.banco !== valor.banco || pessoa.chavePix !== valor.chavePix) {
        pessoa = await tx.pessoa.update({
          where: { id: pessoa.id },
          data: {
            nome: valor.nomeDiarista,
            banco: valor.banco,
            chavePix: valor.chavePix,
            tipo: "DIARISTA",
            ativo: true,
          },
        });
        await registrar(tx, usuario.id, "ATUALIZAR_PESSOA", "Pessoa", pessoa.id, {
          resumo: `Atualizou banco e Pix de ${pessoa.nome}.`,
        });
      }

      let ausenteId: string | null = null;
      if (valor.nomeAusente) {
        let ausente = await tx.pessoa.findFirst({ where: { tipo: "FUNCIONARIO", nome: valor.nomeAusente } });
        if (!ausente) {
          ausente = await tx.pessoa.create({ data: { nome: valor.nomeAusente, tipo: "FUNCIONARIO" } });
          await registrar(tx, usuario.id, "CRIAR_PESSOA", "Pessoa", ausente.id, {
            resumo: `Cadastrou o funcionário ${ausente.nome}.`,
          });
        }
        ausenteId = ausente.id;
      }

      const validadeAnterior = existente?.atestadoValidade;
      const atestadoValidade = !valor.exigeAtestado
        ? "NAO_APLICA"
        : validadeAnterior && validadeAnterior !== "NAO_APLICA"
          ? validadeAnterior
          : "PENDENTE";

      const comum = {
        dataInicial: valor.dataInicial,
        dataFinal: valor.dataFinal,
        quantidade: valor.quantidade,
        valorDiaCentavos: valor.valorDiaCentavos,
        totalCentavos: valor.totalCentavos,
        totalJustificativa: valor.totalJustificativa,
        solicitanteId: valor.solicitanteId,
        posto: valor.posto,
        motivo: valor.motivo,
        exigeAtestado: valor.exigeAtestado,
        nomeAusente: valor.nomeAusente,
        ausenteId,
        funcao: valor.funcao,
        pessoaId: pessoa.id,
        atestadoValidade,
        observacao: valor.observacao,
        overrideJustificativa: valor.overrideJustificativa,
        overridePorId: valor.overrideJustificativa ? usuario.id : null,
        overrideEm: valor.overrideJustificativa ? new Date() : null,
      };

      const diaria = existente
        ? await tx.diaria.update({ where: { id: existente.id }, data: comum })
        : await tx.diaria.create({
            data: {
              ...comum,
              status: statusInicial(usuario.papel),
              criadoPorId: usuario.id,
            },
          });

      await tx.diariaDia.deleteMany({ where: { diariaId: diaria.id } });
      await tx.diariaDia.createMany({
        data: valor.datas.map((data) => ({ diariaId: diaria.id, data })),
      });

      if (arquivoSalvo && arquivo && mime) {
        await tx.anexo.create({
          data: {
            diariaId: diaria.id,
            nomeOriginal: arquivo.nomeOriginal.slice(0, 180) || "atestado",
            arquivo: arquivoSalvo,
            mimeType: mime,
            tamanho: arquivo.tamanho,
            conteudo: new Uint8Array(arquivo.buffer),
            enviadoPorId: usuario.id,
          },
        });
        await registrar(tx, usuario.id, "ANEXAR_ATESTADO", "Diaria", diaria.id, {
          resumo: `Anexou ${arquivo.nomeOriginal || "atestado"}.`,
        });
      }

      await registrar(tx, usuario.id, existente ? "EDITAR_DIARIA" : "CRIAR_DIARIA", "Diaria", diaria.id, {
        resumo: existente
          ? `Atualizou a diária de ${valor.nomeDiarista}.`
          : `Lançou diária de ${valor.nomeDiarista} em ${valor.posto}.`,
        totalCentavos: valor.totalCentavos,
        status: existente ? existente.status : statusInicial(usuario.papel),
      });

      if (valor.overrideJustificativa) {
        await registrar(tx, usuario.id, "OVERRIDE_DUPLICIDADE", "Diaria", diaria.id, {
          resumo: "Autorizou lançamento com duplicidade exata.",
          justificativa: valor.overrideJustificativa,
          conflitos: deteccao.exatos.map((item) => ({ diariaId: item.diariaId, data: item.data })),
        });
      }

      return diaria.id;
    });

    const mensagem = existente
      ? "Diária atualizada."
      : usuario.papel === "DP"
        ? "Diária lançada e enviada para pagamento."
        : "Diária enviada para revisão do Departamento Pessoal.";
    return { ok: true, id: salvaId, mensagem };
  } catch (erro) {
    if (arquivoSalvo) await removerUpload(arquivoSalvo);
    console.error(erro);
    return {
      ok: false,
      erros: { formulario: "Não foi possível salvar o lançamento. Tente novamente." },
      conflitos,
    };
  }
}
