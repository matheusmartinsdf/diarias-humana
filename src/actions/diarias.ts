"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { EstadoFormulario } from "@/domain/formulario";
import { exigirUsuario } from "@/lib/auth";
import { caminhoInterno } from "@/lib/params";
import { gravarDiaria, type ArquivoRecebido, type DadosFormulario } from "@/server/gravar";
import { aprovarDiaria, cancelarDiaria, estornarPagamento, recusarDiaria } from "@/server/operacoes";

function revalidar() {
  for (const caminho of ["/painel", "/diarias", "/pagamentos", "/atestados", "/duplicidades", "/pessoas", "/auditoria"]) {
    revalidatePath(caminho);
  }
}

function lerTexto(formData: FormData, nome: string) {
  const valor = formData.get(nome);
  return typeof valor === "string" ? valor : "";
}

async function lerArquivoAsync(formData: FormData): Promise<ArquivoRecebido | null> {
  const valor = formData.get("atestado");
  if (!valor || typeof valor === "string" || valor.size <= 0) return null;
  const buffer = Buffer.from(await valor.arrayBuffer());
  return { buffer, nomeOriginal: valor.name || "atestado", tipo: valor.type || "", tamanho: valor.size };
}

function dadosDe(formData: FormData): DadosFormulario {
  return {
    id: lerTexto(formData, "id") || undefined,
    dataInicial: lerTexto(formData, "dataInicial"),
    dataFinal: lerTexto(formData, "dataFinal"),
    valorDia: lerTexto(formData, "valorDia"),
    ajustarTotal: formData.get("ajustarTotal") === "on",
    total: lerTexto(formData, "total"),
    totalJustificativa: lerTexto(formData, "totalJustificativa"),
    posto: lerTexto(formData, "posto"),
    motivo: lerTexto(formData, "motivo"),
    nomeAusente: lerTexto(formData, "nomeAusente"),
    funcao: lerTexto(formData, "funcao"),
    nomeDiarista: lerTexto(formData, "nomeDiarista"),
    cpf: lerTexto(formData, "cpf"),
    banco: lerTexto(formData, "banco"),
    chavePix: lerTexto(formData, "chavePix"),
    solicitanteId: lerTexto(formData, "solicitanteId"),
    observacao: lerTexto(formData, "observacao"),
    overrideJustificativa: lerTexto(formData, "overrideJustificativa"),
  };
}

export async function salvarDiaria(_anterior: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const resultado = await gravarDiaria(usuario, dadosDe(formData), await lerArquivoAsync(formData));
  if (!resultado.ok) return { erros: resultado.erros, conflitos: resultado.conflitos };
  revalidar();
  revalidatePath(`/diarias/${resultado.id}`);
  revalidatePath(`/pessoas`);
  redirect(`/diarias/${resultado.id}?aviso=${encodeURIComponent(resultado.mensagem)}`);
}

async function voltarCom(formData: FormData, resultado: { ok: boolean; mensagem: string }, fallback: string) {
  const destino = caminhoInterno(lerTexto(formData, "voltar"), fallback);
  const separador = destino.includes("?") ? "&" : "?";
  const chave = resultado.ok ? "aviso" : "erro";
  redirect(`${destino}${separador}${chave}=${encodeURIComponent(resultado.mensagem)}`);
}

export async function acaoAprovar(formData: FormData) {
  const usuario = await exigirUsuario();
  const resultado = await aprovarDiaria(usuario, lerTexto(formData, "id"));
  if (resultado.ok) revalidar();
  await voltarCom(formData, resultado, `/diarias/${lerTexto(formData, "id")}`);
}

export async function acaoRecusar(formData: FormData) {
  const usuario = await exigirUsuario();
  const id = lerTexto(formData, "id");
  const resultado = await recusarDiaria(usuario, id, lerTexto(formData, "motivo"));
  if (resultado.ok) revalidar();
  await voltarCom(formData, resultado, `/diarias/${id}`);
}

export async function acaoCancelar(formData: FormData) {
  const usuario = await exigirUsuario();
  const id = lerTexto(formData, "id");
  const resultado = await cancelarDiaria(usuario, id, lerTexto(formData, "motivo"));
  if (resultado.ok) revalidar();
  await voltarCom(formData, resultado, `/diarias/${id}`);
}

export async function acaoEstornar(formData: FormData) {
  const usuario = await exigirUsuario();
  const id = lerTexto(formData, "id");
  const resultado = await estornarPagamento(usuario, id);
  if (resultado.ok) revalidar();
  await voltarCom(formData, resultado, `/diarias/${id}`);
}
