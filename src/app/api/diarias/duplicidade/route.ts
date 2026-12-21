import { NextResponse } from "next/server";
import { cpfValido } from "@/domain/cpf";
import { enumerarDias, interpretarData } from "@/domain/dates";
import { detectarDuplicidades } from "@/domain/duplicates";
import { obterUsuario } from "@/lib/auth";
import { coberturasEntre } from "@/server/coberturas";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const usuario = await obterUsuario();
  if (!usuario) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  const corpo = (await request.json().catch(() => null)) as {
    cpf?: string;
    posto?: string;
    dataInicial?: string;
    dataFinal?: string;
    excludeId?: string;
  } | null;
  const inicio = interpretarData(String(corpo?.dataInicial ?? ""));
  const fim = interpretarData(String(corpo?.dataFinal ?? ""));
  if (!inicio || !fim || !cpfValido(String(corpo?.cpf ?? ""))) {
    return NextResponse.json({ exatos: [], alertas: [] });
  }
  const periodo = enumerarDias(inicio, fim);
  if (!periodo.ok) return NextResponse.json({ exatos: [], alertas: [] });
  const coberturas = await coberturasEntre(inicio, fim);
  const resultado = detectarDuplicidades(
    {
      diariaId: corpo?.excludeId || undefined,
      cpf: String(corpo?.cpf ?? ""),
      posto: String(corpo?.posto ?? ""),
      datas: periodo.dias,
    },
    coberturas,
  );
  return NextResponse.json(resultado);
}
