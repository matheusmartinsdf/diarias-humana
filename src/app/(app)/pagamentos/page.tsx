import Link from "next/link";
import { DataBR } from "@/components/DataBR";
import { TabelaPagamentos } from "@/components/TabelaPagamentos";
import { ROTULO_STATUS, STATUS_DIARIA } from "@/domain/catalog";
import { hojeSaoPaulo } from "@/domain/dates";
import { formatarBRL } from "@/domain/money";
import { pode } from "@/domain/permissions";
import { exigirPapeis } from "@/lib/auth";
import { consultaUrl, periodoConsulta, textoParam } from "@/lib/params";
import { buscarPagamentos } from "@/server/consultas";

export const metadata = { title: "Pagamentos" };

export default async function PagamentosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const usuario = await exigirPapeis(["DP", "CEO", "FINANCEIRO"]);
  const sp = await searchParams;
  const tudo = textoParam(sp.tudo) === "1";
  const status = textoParam(sp.status) || "A_PAGAR";
  const periodo = periodoConsulta(textoParam(sp.de), textoParam(sp.ate), tudo);
  const linhas = await buscarPagamentos(usuario, {
    de: periodo?.de,
    ate: periodo?.ate,
    status,
  });
  const total = linhas.reduce((soma, linha) => soma + linha.totalCentavos, 0);
  const exportar = {
    de: periodo?.de,
    ate: periodo?.ate,
    status,
  };
  const voltar = consultaUrl("/pagamentos", { ...exportar, tudo: tudo ? "1" : undefined });

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-terra">Para o Sr. Alberto</p>
          <h1 className="font-display text-4xl">Pagamentos</h1>
          <p className="mt-1 text-muted">
            {linhas.length} lançamento(s) · <strong>{formatarBRL(total)}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-primary" data-testid="btn-export-pdf" href={consultaUrl("/api/relatorios/pagamentos/pdf", exportar)}>
            PDF
          </a>
          <a className="btn btn-ghost" data-testid="btn-export-xlsx" href={consultaUrl("/api/relatorios/pagamentos/xlsx", exportar)}>
            Excel
          </a>
        </div>
      </header>

      <form className="card mt-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5" method="get">
        <label>
          <span className="rotulo">De</span>
          <DataBR name="de" iso={periodo?.de ?? ""} />
        </label>
        <label>
          <span className="rotulo">Até</span>
          <DataBR name="ate" iso={periodo?.ate ?? ""} />
        </label>
        <label>
          <span className="rotulo">Situação</span>
          <select className="select" name="status" defaultValue={status}>
            {STATUS_DIARIA.map((item) => (
              <option key={item} value={item}>
                {ROTULO_STATUS[item]}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2 lg:col-span-2">
          <button className="btn btn-primary" type="submit">
            Filtrar
          </button>
          <Link className="btn btn-ghost" href="/pagamentos?tudo=1&status=A_PAGAR">
            Toda a fila
          </Link>
        </div>
      </form>

      <div className="mt-4">
        {linhas.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma diária neste recorte.</p>
        ) : (
          <TabelaPagamentos linhas={linhas} podePagar={pode(usuario.papel, "diaria.pagar")} voltar={voltar} hoje={hojeSaoPaulo()} />
        )}
      </div>
    </div>
  );
}
