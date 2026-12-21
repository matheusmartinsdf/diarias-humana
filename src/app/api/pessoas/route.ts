import { NextResponse } from "next/server";
import { obterUsuario } from "@/lib/auth";
import { buscarPessoaPorCpf, buscarPessoasPorNome } from "@/server/consultas";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const usuario = await obterUsuario();
  if (!usuario) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  const url = new URL(request.url);
  const cpf = url.searchParams.get("cpf");
  if (cpf) {
    const pessoa = await buscarPessoaPorCpf(cpf);
    return NextResponse.json({
      pessoa: pessoa
        ? { id: pessoa.id, nome: pessoa.nome, cpf: pessoa.cpf, banco: pessoa.banco, chavePix: pessoa.chavePix, tipo: pessoa.tipo }
        : null,
    });
  }
  const pessoas = await buscarPessoasPorNome(url.searchParams.get("q") ?? "");
  return NextResponse.json({
    pessoas: pessoas.map((pessoa) => ({
      id: pessoa.id,
      nome: pessoa.nome,
      cpf: pessoa.cpf,
      banco: pessoa.banco,
      chavePix: pessoa.chavePix,
    })),
  });
}
