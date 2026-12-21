import Link from "next/link";
import { acaoAnexarAtestado, acaoRevisarAtestado } from "@/actions/atestados";
import { DataBR } from "@/components/DataBR";
import { ValidadeBadge } from "@/components/StatusBadge";
import { ROTULO_VALIDADE, VALIDADES } from "@/domain/catalog";
import { formatarCpf } from "@/domain/cpf";
import { formatarPeriodo } from "@/domain/dates";
import { pode } from "@/domain/permissions";
import { exigirUsuario } from "@/lib/auth";
import { consultaUrl, periodoConsulta, textoParam } from "@/lib/params";
import { listarAtestados } from "@/server/consultas";

export const metadata = { title: "Atestados" };

export default async function AtestadosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const usuario = await exigirUsuario();
  const sp = await searchParams;
  const tudo = textoParam(sp.tudo) === "1" || !textoParam(sp.de);
  const periodo = periodoConsulta(textoParam(sp.de), textoParam(sp.ate), tudo);
  const validade = textoParam(sp.validade);
  const anexo = textoParam(sp.anexo);
  const itens = await listarAtestados(usuario, {
    de: periodo?.de,
    ate: periodo?.ate,
    validade,
    anexo,
  });
  const semAnexo = itens.filter((item) => item.anexos.length === 0).length;
  const voltar = consultaUrl("/atestados", {
    de: periodo?.de,
    ate: periodo?.ate,
    validade,
    anexo,
    tudo: tudo ? "1" : undefined,
  });
  const podeRevisar = pode(usuario.papel, "atestado.revisar");

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Verificação dos atestados</h1>
          <p className="mt-1 text-muted">
            {itens.length} diária(s) de atestado · {semAnexo} sem anexo
          </p>
        </div>
        {pode(usuario.papel, "relatorio.exportar") ? (
          <a className="btn btn-ghost" href={consultaUrl("/api/relatorios/atestados/xlsx", { de: periodo?.de, ate: periodo?.ate, validade, anexo })}>
            Excel
          </a>
        ) : null}
      </header>

      <form className="card mt-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5" method="get">
        <input type="hidden" name="tudo" value="0" />
        <label>
          <span className="rotulo">De</span>
          <DataBR name="de" iso={periodo?.de ?? ""} />
        </label>
        <label>
          <span className="rotulo">Até</span>
          <DataBR name="ate" iso={periodo?.ate ?? ""} />
        </label>
        <label>
          <span className="rotulo">Validade</span>
          <select className="select" name="validade" defaultValue={validade}>
            <option value="">Todas</option>
            {VALIDADES.filter((item) => item !== "NAO_APLICA").map((item) => (
              <option key={item} value={item}>
                {ROTULO_VALIDADE[item]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="rotulo">Anexo</span>
          <select className="select" name="anexo" defaultValue={anexo}>
            <option value="">Todos</option>
            <option value="com">Com anexo</option>
            <option value="sem">Sem anexo</option>
          </select>
        </label>
        <div className="flex items-end">
          <button className="btn btn-primary w-full" type="submit">
            Filtrar
          </button>
        </div>
      </form>

      <div className="mt-4 space-y-3">
        {itens.map((item) => (
          <article key={item.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Link className="font-semibold underline decoration-line underline-offset-2" href={`/diarias/${item.id}`}>
                  {item.pessoa.nome}
                </Link>
                <p className="text-sm text-muted">
                  {item.pessoa.cpf ? formatarCpf(item.pessoa.cpf) : ""} · {item.posto}
                </p>
                <p className="text-sm">
                  {formatarPeriodo(item.dataInicial, item.dataFinal)} · {item.motivo} · {item.solicitante.nome}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.anexos.length ? "bg-moss text-pine" : "bg-danger-soft text-danger"}`}>
                  {item.anexos.length ? "Com anexo" : "Sem anexo"}
                </span>
                <ValidadeBadge validade={item.atestadoValidade} />
              </div>
            </div>
            {item.anexos[0]?.mimeType.startsWith("image/") ? (
              // O otimizador do next/image buscaria a rota sem o cookie de sessão.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/anexos/${item.anexos[0].id}`} alt="Prévia do atestado" className="mt-3 h-28 rounded-xl object-cover" />
            ) : null}
            {item.anexos[0] && !item.anexos[0].mimeType.startsWith("image/") ? (
              <a className="mt-3 inline-block text-sm font-semibold underline" href={`/api/anexos/${item.anexos[0].id}`}>
                Abrir PDF
              </a>
            ) : null}
            {podeRevisar ? (
              <form action={acaoRevisarAtestado} className="mt-4 grid gap-3 lg:grid-cols-[180px_1fr_auto] lg:items-end">
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="voltar" value={voltar} />
                <label>
                  <span className="rotulo">Validade</span>
                  <select className="select" name="validade" defaultValue={item.atestadoValidade === "NAO_APLICA" ? "PENDENTE" : item.atestadoValidade}>
                    <option value="PENDENTE">Pendente</option>
                    <option value="VALIDO">Válido</option>
                    <option value="INVALIDO">Inválido</option>
                  </select>
                </label>
                <label>
                  <span className="rotulo">Notas</span>
                  <input className="campo" name="notas" defaultValue={item.atestadoNotas ?? ""} />
                </label>
                <button className="btn btn-primary" type="submit">
                  Salvar
                </button>
              </form>
            ) : null}
            {podeRevisar && item.anexos.length === 0 ? (
              <form action={acaoAnexarAtestado} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="voltar" value={voltar} />
                <label className="flex-1">
                  <span className="rotulo">Anexar agora</span>
                  <input className="campo" type="file" name="atestado" accept="image/jpeg,image/png,image/webp,application/pdf" required />
                </label>
                <button className="btn btn-ghost" type="submit">
                  Enviar
                </button>
              </form>
            ) : null}
          </article>
        ))}
        {itens.length === 0 ? <p className="text-sm text-muted">Nenhuma diária de atestado neste recorte.</p> : null}
      </div>
    </div>
  );
}
