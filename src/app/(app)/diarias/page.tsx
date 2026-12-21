import Link from "next/link";
import { DataBR } from "@/components/DataBR";
import { StatusBadge } from "@/components/StatusBadge";
import { ROTULO_STATUS, STATUS_DIARIA } from "@/domain/catalog";
import { formatarBRL } from "@/domain/money";
import { pode } from "@/domain/permissions";
import { exigirUsuario } from "@/lib/auth";
import { consultaUrl, numeroParam, textoParam } from "@/lib/params";
import { interpretarData } from "@/domain/dates";
import { listarDiarias, listarPostos } from "@/server/consultas";

export const metadata = { title: "Diárias" };

export default async function DiariasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const usuario = await exigirUsuario();
  const sp = await searchParams;
  const filtro = {
    q: textoParam(sp.q),
    status: textoParam(sp.status),
    de: interpretarData(textoParam(sp.de)) ?? "",
    ate: interpretarData(textoParam(sp.ate)) ?? "",
    posto: textoParam(sp.posto),
    pagina: numeroParam(sp.pagina),
  };
  const [{ itens, total, paginas, pagina }, postos] = await Promise.all([
    listarDiarias(usuario, { ...filtro, de: filtro.de || undefined, ate: filtro.ate || undefined }),
    listarPostos(),
  ]);
  const base = {
    q: filtro.q,
    status: filtro.status,
    de: filtro.de,
    ate: filtro.ate,
    posto: filtro.posto,
  };

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">{usuario.papel === "SUPERVISOR" ? "Minhas solicitações" : "Diárias"}</h1>
          <p className="mt-1 text-muted">
            {usuario.papel === "SUPERVISOR"
              ? `${total} diária(s) que a Eliane registrou a partir do seu pedido no WhatsApp.`
              : `${total} lançamento(s) com os filtros atuais.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pode(usuario.papel, "diaria.criar") ? (
            <Link className="btn btn-primary" href="/diarias/nova">
              Novo lançamento
            </Link>
          ) : null}
          {pode(usuario.papel, "relatorio.exportar") ? (
            <a className="btn btn-ghost" href={consultaUrl("/api/relatorios/diarias/xlsx", base)}>
              Excel
            </a>
          ) : null}
        </div>
      </header>

      <form className="card mt-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6" method="get">
        <label className="lg:col-span-2">
          <span className="rotulo">Busca</span>
          <input className="campo" name="q" defaultValue={filtro.q} placeholder="Nome, CPF, posto" />
        </label>
        <label>
          <span className="rotulo">Situação</span>
          <select className="select" name="status" defaultValue={filtro.status}>
            <option value="">Todas</option>
            {STATUS_DIARIA.map((status) => (
              <option key={status} value={status}>
                {ROTULO_STATUS[status]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="rotulo">Posto</span>
          <input className="campo" name="posto" list="postos-filtro" defaultValue={filtro.posto} />
          <datalist id="postos-filtro">
            {postos.map((posto) => (
              <option key={posto} value={posto} />
            ))}
          </datalist>
        </label>
        <label>
          <span className="rotulo">De</span>
          <DataBR name="de" iso={filtro.de} />
        </label>
        <label>
          <span className="rotulo">Até</span>
          <DataBR name="ate" iso={filtro.ate} />
        </label>
        <div className="flex items-end gap-2 lg:col-span-6">
          <button className="btn btn-primary" type="submit">
            Filtrar
          </button>
          <Link className="btn btn-ghost" href="/diarias">
            Limpar
          </Link>
        </div>
      </form>

      <div className="mt-4 space-y-3 md:hidden">
        {itens.map((linha) => (
          <Link key={linha.id} href={`/diarias/${linha.id}`} className="card block p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{linha.diarista}</h2>
                <p className="text-sm text-muted">{linha.posto}</p>
              </div>
              <StatusBadge status={linha.status} />
            </div>
            <p className="mt-2 text-sm">{linha.periodo}</p>
            <p className="font-display text-2xl">{formatarBRL(linha.totalCentavos)}</p>
            <p className="text-sm text-muted">{linha.motivo}</p>
          </Link>
        ))}
      </div>

      <div className="card mt-4 hidden overflow-x-auto md:block">
        <table className="tabela">
          <thead>
            <tr>
              <th>Diarista</th>
              <th>Posto</th>
              <th>Período</th>
              <th>Motivo</th>
              <th>Solicitante</th>
              <th>Total</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((linha) => (
              <tr key={linha.id}>
                <td>
                  <Link className="font-semibold underline decoration-line underline-offset-2" href={`/diarias/${linha.id}`}>
                    {linha.diarista}
                  </Link>
                  <p className="text-xs text-muted">{linha.cpf}</p>
                </td>
                <td>{linha.posto}</td>
                <td>{linha.periodo}</td>
                <td>{linha.motivo}</td>
                <td>{linha.solicitante}</td>
                <td className="whitespace-nowrap font-semibold">{formatarBRL(linha.totalCentavos)}</td>
                <td>
                  <StatusBadge status={linha.status} />
                  {linha.rotuloPagamento ? <p className="mt-1 text-xs font-semibold text-pine">{linha.rotuloPagamento}</p> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {itens.length === 0 ? <p className="mt-6 text-sm text-muted">Nenhuma diária com esses filtros.</p> : null}

      {paginas > 1 ? (
        <nav className="mt-4 flex items-center justify-between">
          <Link className="btn btn-ghost" href={consultaUrl("/diarias", { ...base, pagina: String(Math.max(1, pagina - 1)) })}>
            Anterior
          </Link>
          <span className="text-sm text-muted">
            Página {pagina} de {paginas}
          </span>
          <Link className="btn btn-ghost" href={consultaUrl("/diarias", { ...base, pagina: String(Math.min(paginas, pagina + 1)) })}>
            Próxima
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
