import { NextResponse } from "next/server";
import { formatarCpf } from "@/domain/cpf";
import { formatarPeriodo, interpretarData } from "@/domain/dates";
import { ROTULO_VALIDADE, type ValidadeAtestado } from "@/domain/catalog";
import { exigirPapeis } from "@/lib/auth";
import { listarAtestados } from "@/server/consultas";
import { planilhaBuffer } from "@/server/documentos";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const usuario = await exigirPapeis(["DP", "CEO", "FINANCEIRO"]);
  const url = new URL(request.url);
  const itens = await listarAtestados(usuario, {
    de: interpretarData(url.searchParams.get("de") ?? "") ?? undefined,
    ate: interpretarData(url.searchParams.get("ate") ?? "") ?? undefined,
    validade: url.searchParams.get("validade") ?? "",
    anexo: url.searchParams.get("anexo") ?? "",
  });
  const linhas = itens.map((item) => ({
    diarista: item.pessoa.nome,
    cpf: item.pessoa.cpf ? formatarCpf(item.pessoa.cpf) : "",
    posto: item.posto,
    periodo: formatarPeriodo(item.dataInicial, item.dataFinal),
    motivo: item.motivo,
    solicitante: item.solicitante.nome,
    anexo: item.anexos.length > 0 ? "Com anexo" : "Sem anexo",
    validade: ROTULO_VALIDADE[item.atestadoValidade as ValidadeAtestado] ?? item.atestadoValidade,
    notas: item.atestadoNotas ?? "",
  }));
  const arquivo = await planilhaBuffer("Atestados", "Humana — Verificação de atestados", [
    { header: "Diarista", key: "diarista", width: 28 },
    { header: "CPF", key: "cpf", width: 16 },
    { header: "Posto", key: "posto", width: 24 },
    { header: "Período", key: "periodo", width: 28 },
    { header: "Motivo", key: "motivo", width: 24 },
    { header: "Solicitante", key: "solicitante", width: 22 },
    { header: "Anexo", key: "anexo", width: 14 },
    { header: "Validade", key: "validade", width: 14 },
    { header: "Notas", key: "notas", width: 40 },
  ], linhas);
  return new NextResponse(new Uint8Array(arquivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="atestados.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
