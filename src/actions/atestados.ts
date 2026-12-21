"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { caminhoInterno } from "@/lib/params";
import { anexarAtestado, revisarAtestado } from "@/server/operacoes";

function texto(formData: FormData, nome: string) {
  const valor = formData.get(nome);
  return typeof valor === "string" ? valor : "";
}

export async function acaoRevisarAtestado(formData: FormData) {
  const usuario = await exigirUsuario();
  const id = texto(formData, "id");
  const resultado = await revisarAtestado(usuario, id, texto(formData, "validade"), texto(formData, "notas"));
  if (resultado.ok) {
    revalidatePath("/atestados");
    revalidatePath(`/diarias/${id}`);
    revalidatePath("/auditoria");
  }
  const destino = caminhoInterno(texto(formData, "voltar"), "/atestados");
  const separador = destino.includes("?") ? "&" : "?";
  redirect(`${destino}${separador}${resultado.ok ? "aviso" : "erro"}=${encodeURIComponent(resultado.mensagem)}`);
}

export async function acaoAnexarAtestado(formData: FormData) {
  const usuario = await exigirUsuario();
  const id = texto(formData, "id");
  const arquivo = formData.get("atestado");
  const recebido =
    arquivo && typeof arquivo !== "string" && arquivo.size > 0
      ? {
          buffer: Buffer.from(await arquivo.arrayBuffer()),
          nomeOriginal: arquivo.name || "atestado",
          tipo: arquivo.type || "",
          tamanho: arquivo.size,
        }
      : null;
  const resultado = await anexarAtestado(usuario, id, recebido);
  if (resultado.ok) {
    revalidatePath("/atestados");
    revalidatePath(`/diarias/${id}`);
    revalidatePath("/pagamentos");
  }
  const destino = caminhoInterno(texto(formData, "voltar"), `/diarias/${id}`);
  const separador = destino.includes("?") ? "&" : "?";
  redirect(`${destino}${separador}${resultado.ok ? "aviso" : "erro"}=${encodeURIComponent(resultado.mensagem)}`);
}
