import { NextResponse } from "next/server";
import { formatarPeriodo } from "@/domain/dates";
import { rotuloStatus } from "@/domain/catalog";
import { exigirPapeis } from "@/lib/auth";
import { interpretarData } from "@/domain/dates";
import { buscarPagamentos } from "@/server/consultas";
import { pdfPagamentos } from "@/server/documentos";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const usuario = await exigirPapeis(["DP", "CEO", "FINANCEIRO"]);
  const url = new URL(request.url);
  const de = interpretarData(url.searchParams.get("de") ?? "") ?? undefined;
  const ate = interpretarData(url.searchParams.get("ate") ?? "") ?? undefined;
  const status = url.searchParams.get("status") ?? "";
  const linhas = await buscarPagamentos(usuario, { de, ate, status: status || undefined });
  const pdf = await pdfPagamentos(linhas, {
    titulo: "Relatório de diárias para pagamento",
    periodo: de && ate ? formatarPeriodo(de, ate) : "Todo o período filtrado",
    status: status ? rotuloStatus(status) : "A pagar e pagas",
    geradoPor: usuario.nome,
  });
  const nome = `diarias-pagamento-${new Date().toISOString().slice(0, 10)}.pdf`;
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
