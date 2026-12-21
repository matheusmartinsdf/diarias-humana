import { NextResponse } from "next/server";
import { exigirUsuario } from "@/lib/auth";
import { interpretarData } from "@/domain/dates";
import { listarDiarias } from "@/server/consultas";
import { COLUNAS_PAGAMENTO, linhasPagamentoPlanilha, planilhaBuffer } from "@/server/documentos";
import { pode } from "@/domain/permissions";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const usuario = await exigirUsuario();
  if (!pode(usuario.papel, "relatorio.exportar")) {
    return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
  }
  const url = new URL(request.url);
  const { itens } = await listarDiarias(usuario, {
    q: url.searchParams.get("q") ?? "",
    status: url.searchParams.get("status") ?? "",
    de: interpretarData(url.searchParams.get("de") ?? "") ?? undefined,
    ate: interpretarData(url.searchParams.get("ate") ?? "") ?? undefined,
    posto: url.searchParams.get("posto") ?? "",
    pagina: 1,
    limite: 5000,
  });
  const arquivo = await planilhaBuffer("Diárias", "Humana — Diárias", COLUNAS_PAGAMENTO, linhasPagamentoPlanilha(itens));
  return new NextResponse(new Uint8Array(arquivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="diarias.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
