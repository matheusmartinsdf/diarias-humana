"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { ehPapel } from "@/domain/permissions";
import { prisma } from "@/lib/prisma";
import { apagarSessao, gravarSessao } from "@/lib/sessao";
import { registrarSolto } from "@/server/audit";

let hashFalso: string | null = null;

async function hashDeComparacao(hash: string | undefined) {
  if (hash) return hash;
  hashFalso ??= await bcrypt.hash("senha-invalida-humana", 10);
  return hashFalso;
}

export async function entrar(_anterior: { erro?: string }, formData: FormData): Promise<{ erro?: string }> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  const usuario = email ? await prisma.user.findUnique({ where: { email } }) : null;
  const confere = await bcrypt.compare(senha, await hashDeComparacao(usuario?.senhaHash));
  if (!usuario || !usuario.ativo || !confere || !ehPapel(usuario.papel)) {
    return { erro: "E-mail ou senha inválidos." };
  }
  await gravarSessao(usuario.id);
  await registrarSolto(usuario.id, "LOGIN", "User", usuario.id, { resumo: "Entrou no sistema." });
  redirect("/painel");
}

export async function sair() {
  await apagarSessao();
  redirect("/login");
}
