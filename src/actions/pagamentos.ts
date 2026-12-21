"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { caminhoInterno } from "@/lib/params";
import { marcarPagas } from "@/server/operacoes";

export async function acaoMarcarPagas(formData: FormData) {
  const usuario = await exigirUsuario();
  const ids = formData.getAll("ids").flatMap((valor) => (typeof valor === "string" ? [valor] : []));
  const resultado = await marcarPagas(usuario, ids, String(formData.get("dataPagamento") ?? ""));
  if (resultado.ok) {
    revalidatePath("/pagamentos");
    revalidatePath("/diarias");
    revalidatePath("/painel");
    revalidatePath("/auditoria");
    revalidatePath("/pessoas");
  }
  const destino = caminhoInterno(String(formData.get("voltar") ?? ""), "/pagamentos");
  const separador = destino.includes("?") ? "&" : "?";
  const chave = resultado.ok ? "aviso" : "erro";
  redirect(`${destino}${separador}${chave}=${encodeURIComponent(resultado.mensagem)}`);
}
