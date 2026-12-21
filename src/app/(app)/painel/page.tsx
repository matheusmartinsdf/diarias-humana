import Link from "next/link";
import { BarList } from "@/components/BarList";
import { DataBR } from "@/components/DataBR";
import { StatusBadge } from "@/components/StatusBadge";
import { formatarDataBR, formatarPeriodo, hojeSaoPaulo, primeiroDiaMes, ultimoDiaMes } from "@/domain/dates";
import { formatarBRL } from "@/domain/money";
import { pode } from "@/domain/permissions";
import { exigirUsuario } from "@/lib/auth";
import { atalhosPeriodo, periodoConsulta, textoParam } from "@/lib/params";
import { montarPainel } from "@/server/consultas";

export const metadata = { title: "Painel" };

export default async function PainelPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const usuario = await exigirUsuario();
  const sp = await searchParams;
  const hoje = hojeSaoPaulo();
  const periodo = periodoConsulta(textoParam(sp.de), textoParam(sp.ate), false) ?? {
    de: primeiroDiaMes(hoje),
    ate: ultimoDiaMes(hoje),
  };
  const dados = await montarPainel(usuario, periodo.de, periodo.ate);
  const atalhos = atalhosPeriodo();
  const executivo = pode(usuario.papel, "painel.executivo");
  const financeiro = usuario.papel === "FINANCEIRO";
  const maximo = Math.max(...dados.serie.map((dia) => dia.pago + dia.aPagar + dia.pendente), 1);

  return (
    <div>
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold text-terra">
            {executivo ? "Visão da diretoria" : financeiro ? "Financeiro" : usuario.papel === "SUPERVISOR" ? "Solicitadas por você" : "Registro do DP"}
          </p>
          <h1 className="font-display text-4xl">Olá, {usuario.nome.split(" ")[0]}</h1>
          <p className="mt-1 text-muted">Período {formatarPeriodo(periodo.de, periodo.ate)}. Valores em real, dias em America/Sao_Paulo.</p>
        </div>
        <form className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" method="get">
          <DataBR name="de" iso={periodo.de} aria="De" className="campo sm:w-40" />
          <DataBR name="ate" iso={periodo.ate} aria="Até" className="campo sm:w-40" />
          <button className="btn btn-primary col-span-2 sm:col-span-1" type="submit">
            Atualizar
          </button>
          <Link className="btn btn-ghost col-span-2 sm:col-span-1" href={`/painel?de=${atalhos.mesPassado.de}&ate=${atalhos.mesPassado.ate}`}>
            Mês passado
          </Link>
        </form>
      </header>

      <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cartao rotulo="Total no período" valor={formatarBRL(dados.total)} detalhe={`${dados.quantidade} lançamentos`} />
        <Cartao rotulo="Pago" valor={formatarBRL(dados.pago)} detalhe="Baixas confirmadas" />
        <Cartao rotulo="A pagar" valor={formatarBRL(dados.aPagar)} detalhe="No período filtrado" />
        <Cartao rotulo="Fila geral a pagar" valor={formatarBRL(dados.fila.totalCentavos)} detalhe={`${dados.fila.quantidade} em aberto`} />
      </section>

      <section className="card mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-2xl">Gasto por dia coberto</h2>
          <p className="text-xs text-muted">
            <span className="mr-3 inline-block h-2 w-2 rounded-full bg-pine" /> Pago
            <span className="mx-3 inline-block h-2 w-2 rounded-full bg-terra" /> A pagar
            <span className="mx-3 inline-block h-2 w-2 rounded-full bg-gold" /> Em revisão
          </p>
        </div>
        <div className="mt-4 overflow-x-auto">
          <div className="flex items-end gap-1" style={{ minWidth: Math.max(dados.serie.length * 36, 320) }}>
            {dados.serie.map((dia, indice) => {
              const soma = dia.pago + dia.aPagar + dia.pendente;
              const rotulo = formatarDataBR(dia.data).slice(0, 5);
              const mostraDia = dados.serie.length <= 16 || indice % 5 === 0 || indice === dados.serie.length - 1;
              return (
                <div key={dia.data} className="flex min-w-4 flex-1 flex-col items-center" title={`${formatarDataBR(dia.data)} · ${formatarBRL(soma)}`}>
                  <div className="flex h-36 w-full flex-col justify-end">
                    <div className="rounded-t bg-gold" style={{ height: `${(dia.pendente / maximo) * 100}%` }} />
                    <div className="bg-terra" style={{ height: `${(dia.aPagar / maximo) * 100}%` }} />
                    <div className="bg-pine" style={{ height: `${(dia.pago / maximo) * 100}%` }} />
                  </div>
                  <span className="mt-1 h-4 text-[10px] text-muted">{mostraDia ? rotulo : ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {executivo ? (
        <section className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="card p-4 sm:p-5">
            <h2 className="font-display text-2xl">Quem mais solicita</h2>
            <p className="mb-4 text-sm text-muted">Supervisores, por quantidade de lançamentos no período.</p>
            <BarList
              itens={dados.ranking.map((item) => ({ label: item.nome, value: item.valor, hint: `${item.quantidade} diárias` }))}
              vazio="Nenhuma diária neste período."
            />
          </div>
          <div className="card p-4 sm:p-5">
            <h2 className="font-display text-2xl">Lançamentos criados por dia</h2>
            <p className="mb-4 text-sm text-muted">Quando a diária entrou no sistema, não o dia da cobertura.</p>
            <BarList
              modo="quantidade"
              itens={dados.lancadas.map((item) => ({ label: formatarDataBR(item.data), value: item.quantidade }))}
              vazio="Nenhum lançamento criado neste período."
            />
          </div>
          <div className="card p-4 sm:p-5">
            <h2 className="font-display text-2xl">Por posto</h2>
            <div className="mt-4">
              <BarList itens={dados.postos} vazio="Sem gasto no período." />
            </div>
          </div>
          <div className="card p-4 sm:p-5">
            <h2 className="font-display text-2xl">Por motivo</h2>
            <div className="mt-4">
              <BarList itens={dados.motivos} vazio="Sem gasto no período." />
            </div>
          </div>
          <div className="card p-4 sm:p-5 lg:col-span-2">
            <h2 className="font-display text-2xl">Por mês</h2>
            <div className="mt-4">
              <BarList itens={dados.meses} vazio="Sem gasto no período." />
            </div>
          </div>
        </section>
      ) : null}

      {financeiro ? (
        <section className="card mt-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl">Pronto para o Sr. Alberto</h2>
              <p className="text-sm text-muted">A fila inteira a pagar está em Pagamentos, com PDF e Excel.</p>
            </div>
            <Link className="btn btn-primary" href="/pagamentos?tudo=1&status=A_PAGAR">
              Abrir relatório
            </Link>
          </div>
          <div className="mt-4">
            <BarList itens={dados.postos} vazio="Nada a pagar neste período." />
          </div>
        </section>
      ) : null}

      <section className="mt-4">
        <h2 className="font-display text-2xl">Últimos lançamentos</h2>
        <div className="mt-3 grid gap-3">
          {dados.recentes.length === 0 ? <p className="text-sm text-muted">Nenhuma diária por aqui ainda.</p> : null}
          {dados.recentes.map((linha) => (
            <Link key={linha.id} href={`/diarias/${linha.id}`} className="card flex items-center justify-between gap-3 p-4">
              <span>
                <span className="block font-semibold">{linha.diarista}</span>
                <span className="block text-sm text-muted">
                  {linha.posto} · {linha.periodo}
                </span>
              </span>
              <span className="text-right">
                <StatusBadge status={linha.status} />
                <span className="mt-1 block text-sm font-semibold">{formatarBRL(linha.totalCentavos)}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Cartao({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe: string }) {
  return (
    <article className="card p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-muted">{rotulo}</p>
      <p className="mt-2 font-display text-2xl leading-none sm:text-3xl">{valor}</p>
      <p className="mt-2 text-xs text-muted">{detalhe}</p>
    </article>
  );
}
