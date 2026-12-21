import { NextResponse } from "next/server";
import { exigirPapeis } from "@/lib/auth";
import { interpretarData } from "@/domain/dates";
import { buscarPagamentos } from "@/server/consultas";
import { COLUNAS_PAGAMENTO, linhasPagamentoPlanilha, planilhaBuffer } from "@/server/documentos";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const usuario = await exigirPapeis(["DP", "CEO", "FINANCEIRO"]);
  const url = new URL(request.url);
  const de = interpretarData(url.searchParams.get("de") ?? "") ?? undefined;
  const ate = interpretarData(url.searchParams.get("ate") ?? "") ?? undefined;
  const status = url.searchParams.get("status") ?? "";
  const linhas = await buscarPagamentos(usuario, { de, ate, status: status || undefined });
  const arquivo = await planilhaBuffer(
    "Pagamentos",
    "Humana — Relatório de diárias para pagamento",
    COLUNAS_PAGAMENTO,
    linhasPagamentoPlanilha(linhas),
  );
  const nome = `diarias-pagamento-${new Date().toISOString().slice(0, 10)}.xlsx`;
  return new NextResponse(new Uint8Array(arquivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
