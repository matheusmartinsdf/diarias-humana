import { redirect } from "next/navigation";
import { ehPapel, type Papel } from "@/domain/permissions";
import { prisma } from "./prisma";
import { lerSessaoAtual } from "./sessao";

export type UsuarioSessao = {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
};

export async function obterUsuario(): Promise<UsuarioSessao | null> {
  const sessao = await lerSessaoAtual();
  if (!sessao) return null;
  const usuario = await prisma.user.findUnique({ where: { id: sessao.uid } });
  if (!usuario?.ativo || !ehPapel(usuario.papel)) return null;
  return { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel };
}

export async function exigirUsuario(): Promise<UsuarioSessao> {
  const usuario = await obterUsuario();
  if (!usuario) redirect("/login");
  return usuario;
}

export async function exigirPapeis(papeis: Papel[]): Promise<UsuarioSessao> {
  const usuario = await exigirUsuario();
  if (!papeis.includes(usuario.papel)) {
    redirect(`/painel?erro=${encodeURIComponent("Você não tem permissão para abrir esta tela.")}`);
  }
  return usuario;
}
