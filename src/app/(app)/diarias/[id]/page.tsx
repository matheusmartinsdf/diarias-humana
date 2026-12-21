import Link from "next/link";
import { notFound } from "next/navigation";
import { acaoAnexarAtestado, acaoRevisarAtestado } from "@/actions/atestados";
import { acaoAprovar, acaoCancelar, acaoEstornar, acaoRecusar } from "@/actions/diarias";
import { acaoMarcarPagas } from "@/actions/pagamentos";
import { Copiar } from "@/components/Copiar";
import { DataBR } from "@/components/DataBR";
import { StatusBadge, ValidadeBadge } from "@/components/StatusBadge";
import { ROTULO_CONFLITO } from "@/domain/duplicates";
import { formatarCpf } from "@/domain/cpf";
import { formatarDataBR, formatarDataHoraSP, formatarPeriodo, hojeSaoPaulo, rotuloPgto } from "@/domain/dates";
import { formatarBRL } from "@/domain/money";
import { pode, podeAnexar, podeEditarDiaria, podeEstornar, podeMarcarPaga } from "@/domain/permissions";
import { exigirUsuario } from "@/lib/auth";
import { lerResumo } from "@/server/audit";
import { obterDiaria } from "@/server/consultas";

export const metadata = { title: "Diária" };

export default async function DiariaPage({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  const carregada = await obterDiaria(usuario, id);
  if (!carregada) notFound();
  const { diaria, conflitos, auditoria } = carregada;
  const hoje = hojeSaoPaulo();
  const propria = diaria.solicitanteId === usuario.id || diaria.criadoPorId === usuario.id;
  const grupos = new Map<string, { tipo: string; nome: string; posto: string; datas: string[]; id: string }>();
  for (const conflito of [...conflitos.exatos, ...conflitos.alertas]) {
    const chave = `${conflito.tipo}:${conflito.diariaId}`;
    const atual = grupos.get(chave);
    if (atual) atual.datas.push(conflito.data);
    else grupos.set(chave, { tipo: conflito.tipo, nome: conflito.pessoaNome, posto: conflito.posto, datas: [conflito.data], id: conflito.diariaId });
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-terra">{diaria.posto}</p>
          <h1 className="font-display text-4xl">{diaria.pessoa.nome}</h1>
          <p className="mt-1 text-muted">{formatarPeriodo(diaria.dataInicial, diaria.dataFinal)}</p>
        </div>
        <div className="text-right">
          <StatusBadge status={diaria.status} />
          <p className="mt-2 font-display text-3xl">{formatarBRL(diaria.totalCentavos)}</p>
        </div>
      </header>

      {diaria.dataPagamento ? (
        <p className="rounded-2xl bg-moss px-4 py-3 text-sm font-semibold text-pine" data-testid="rotulo-pgto">
          {rotuloPgto(diaria.dataPagamento)} em {formatarDataBR(diaria.dataPagamento)}
          {diaria.pagoPor ? ` · baixa por ${diaria.pagoPor.nome}` : ""}
          {diaria.pagoEm ? ` · ${formatarDataHoraSP(diaria.pagoEm)}` : ""}
        </p>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="card p-4 sm:p-6">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Item termo="CPF" valor={diaria.pessoa.cpf ? formatarCpf(diaria.pessoa.cpf) : "—"} />
            <Item termo="Função" valor={diaria.funcao} />
            <Item termo="Motivo" valor={diaria.motivo} />
            <Item termo="Funcionário ausente" valor={diaria.nomeAusente || "—"} />
            <Item termo="Solicitado por" valor={diaria.solicitante.nome} />
            <Item termo="Lançado por" valor={diaria.criadoPor.nome} />
            <Item termo="Dias" valor={String(diaria.quantidade)} />
            <Item termo="Valor do dia" valor={formatarBRL(diaria.valorDiaCentavos)} />
          </dl>
          {diaria.totalJustificativa ? <p className="mt-4 text-sm text-muted">Total ajustado: {diaria.totalJustificativa}</p> : null}
          {diaria.observacao ? <p className="mt-4 text-sm">{diaria.observacao}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {diaria.dias.map((dia) => (
              <span key={dia.data} className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold">
                {formatarDataBR(dia.data)}
              </span>
            ))}
          </div>
          {diaria.overrideJustificativa ? (
            <p className="mt-4 rounded-2xl bg-gold-soft px-3 py-2 text-sm text-gold">
              Exceção de duplicidade autorizada{diaria.overridePor ? ` por ${diaria.overridePor.nome}` : ""}: {diaria.overrideJustificativa}
            </p>
          ) : null}
        </div>

        <div className="card p-4 sm:p-6">
          <h2 className="font-display text-2xl">Pagamento</h2>
          <p className="mt-2 text-sm text-muted">{diaria.pessoa.banco || "Banco não informado"}</p>
          <p className="mt-1 break-all font-semibold">{diaria.pessoa.chavePix || "Sem chave Pix"}</p>
          {diaria.pessoa.chavePix ? (
            <div className="mt-3">
              <Copiar valor={diaria.pessoa.chavePix} rotulo="Copiar Pix" />
            </div>
          ) : null}
          <Link className="mt-4 inline-block text-sm font-semibold underline" href={`/pessoas/${diaria.pessoaId}`}>
            Histórico desta pessoa
          </Link>
        </div>
      </section>

      {[...grupos.values()].length > 0 ? (
        <section className="space-y-2">
          {[...grupos.values()].map((grupo) => (
            <p key={grupo.id + grupo.tipo} className={`rounded-2xl px-4 py-3 text-sm ${grupo.tipo === "EXATO" ? "bg-danger-soft text-danger" : "bg-gold-soft text-gold"}`}>
              <strong>{ROTULO_CONFLITO[grupo.tipo as keyof typeof ROTULO_CONFLITO]}.</strong> {grupo.nome} · {grupo.posto} ·{" "}
              {grupo.datas.map(formatarDataBR).join(", ")}.{" "}
              <Link className="underline" href={`/diarias/${grupo.id}`}>
                Abrir
              </Link>
            </p>
          ))}
        </section>
      ) : null}

      {diaria.exigeAtestado ? (
        <section className="card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl">Atestado</h2>
            <ValidadeBadge validade={diaria.atestadoValidade} />
          </div>
          {diaria.anexos.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-danger-soft px-3 py-2 text-sm text-danger">Sem anexo. A verificação fica pendente até a imagem chegar.</p>
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {diaria.anexos.map((anexo) => (
                <li key={anexo.id} className="rounded-2xl border border-line p-3">
                  {anexo.mimeType.startsWith("image/") ? (
                    // O otimizador do next/image buscaria a rota sem o cookie de sessão.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/anexos/${anexo.id}`} alt="Atestado" className="mb-3 max-h-64 w-full rounded-xl object-contain bg-paper" />
                  ) : (
                    <iframe title="Atestado em PDF" src={`/api/anexos/${anexo.id}`} className="mb-3 h-64 w-full rounded-xl bg-paper" />
                  )}
                  <a className="text-sm font-semibold underline" href={`/api/anexos/${anexo.id}?download=1`}>
                    Baixar {anexo.nomeOriginal}
                  </a>
                  <p className="text-xs text-muted">
                    Enviado por {anexo.enviadoPor.nome} · {formatarDataHoraSP(anexo.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {diaria.atestadoNotas ? <p className="mt-3 text-sm">{diaria.atestadoNotas}</p> : null}
          {pode(usuario.papel, "atestado.revisar") ? (
            <form action={acaoRevisarAtestado} className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
              <input type="hidden" name="id" value={diaria.id} />
              <input type="hidden" name="voltar" value={`/diarias/${diaria.id}`} />
              <label>
                <span className="rotulo">Validade</span>
                <select className="select" name="validade" defaultValue={diaria.atestadoValidade === "NAO_APLICA" ? "PENDENTE" : diaria.atestadoValidade}>
                  <option value="PENDENTE">Pendente</option>
                  <option value="VALIDO">Válido</option>
                  <option value="INVALIDO">Inválido</option>
                </select>
              </label>
              <label>
                <span className="rotulo">Notas da revisão</span>
                <input className="campo" name="notas" defaultValue={diaria.atestadoNotas ?? ""} />
              </label>
              <button className="btn btn-primary" type="submit">
                Salvar revisão
              </button>
            </form>
          ) : null}
          {podeAnexar(usuario.papel, diaria.status, propria) ? (
            <form action={acaoAnexarAtestado} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <input type="hidden" name="id" value={diaria.id} />
              <input type="hidden" name="voltar" value={`/diarias/${diaria.id}`} />
              <label className="flex-1">
                <span className="rotulo">Anexar foto ou PDF</span>
                <input className="campo" type="file" name="atestado" accept="image/jpeg,image/png,image/webp,application/pdf" required />
              </label>
              <button className="btn btn-ghost" type="submit">
                Enviar anexo
              </button>
            </form>
          ) : null}
        </section>
      ) : null}

      <section className="grid gap-3 lg:grid-cols-2">
        {pode(usuario.papel, "diaria.aprovar") && diaria.status === "PENDENTE_REVISAO" ? (
          <form action={acaoAprovar} className="card p-4">
            <input type="hidden" name="id" value={diaria.id} />
            <input type="hidden" name="voltar" value={`/diarias/${diaria.id}`} />
            <h2 className="font-display text-xl">Revisão do DP</h2>
            <button className="btn btn-primary mt-3" type="submit">
              Aprovar para pagamento
            </button>
          </form>
        ) : null}
        {podeMarcarPaga(usuario.papel, diaria.status) ? (
          <form action={acaoMarcarPagas} className="card p-4">
            <input type="hidden" name="ids" value={diaria.id} />
            <input type="hidden" name="voltar" value={`/diarias/${diaria.id}`} />
            <h2 className="font-display text-xl">Registrar PGTO</h2>
            <label className="mt-3 block">
              <span className="rotulo">Data do pagamento</span>
              <DataBR name="dataPagamento" iso={hoje} obrigatorio />
            </label>
            <button className="btn btn-primary mt-3" type="submit" data-testid="btn-marcar-paga">
              Marcar como paga
            </button>
          </form>
        ) : null}
        {podeEditarDiaria(usuario.papel, usuario.id, diaria) ? (
          <div className="card p-4">
            <h2 className="font-display text-xl">Corrigir lançamento</h2>
            <Link className="btn btn-ghost mt-3" href={`/diarias/${diaria.id}/editar`}>
              Editar
            </Link>
          </div>
        ) : null}
        {podeEstornar(usuario.papel, diaria.status) ? (
          <form action={acaoEstornar} className="card p-4">
            <input type="hidden" name="id" value={diaria.id} />
            <input type="hidden" name="voltar" value={`/diarias/${diaria.id}`} />
            <h2 className="font-display text-xl">Desfazer baixa</h2>
            <p className="mt-1 text-sm text-muted">A diária volta para a fila a pagar. A auditoria guarda o estorno.</p>
            <button className="btn btn-ghost mt-3" type="submit">
              Desfazer pagamento
            </button>
          </form>
        ) : null}
        {pode(usuario.papel, "diaria.recusar") && (diaria.status === "PENDENTE_REVISAO" || diaria.status === "A_PAGAR") ? (
          <form action={acaoRecusar} className="card p-4">
            <input type="hidden" name="id" value={diaria.id} />
            <input type="hidden" name="voltar" value={`/diarias/${diaria.id}`} />
            <h2 className="font-display text-xl">Recusar</h2>
            <textarea className="textarea mt-3" name="motivo" required minLength={5} placeholder="Motivo da recusa" />
            <button className="btn btn-danger mt-3" type="submit">
              Recusar lançamento
            </button>
          </form>
        ) : null}
        {pode(usuario.papel, "diaria.cancelar") && diaria.status !== "PAGA" && diaria.status !== "CANCELADA" ? (
          <form action={acaoCancelar} className="card p-4">
            <input type="hidden" name="id" value={diaria.id} />
            <input type="hidden" name="voltar" value={`/diarias/${diaria.id}`} />
            <h2 className="font-display text-xl">Cancelar</h2>
            <textarea className="textarea mt-3" name="motivo" required minLength={5} placeholder="Motivo do cancelamento" />
            <button className="btn btn-ghost mt-3" type="submit">
              Cancelar diária
            </button>
          </form>
        ) : null}
      </section>

      {pode(usuario.papel, "auditoria.ver") ? (
        <section className="card p-4 sm:p-6">
          <h2 className="font-display text-2xl">Histórico deste lançamento</h2>
          <ul className="mt-3 space-y-3">
            {auditoria.map((evento) => (
              <li key={evento.id} className="text-sm">
                <p className="font-semibold">{lerResumo(evento.detalhes)}</p>
                <p className="text-xs text-muted">
                  {evento.actor?.nome ?? "Sistema"} · {formatarDataHoraSP(evento.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Item({ termo, valor }: { termo: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-wide text-muted">{termo}</dt>
      <dd className="mt-1">{valor}</dd>
    </div>
  );
}
