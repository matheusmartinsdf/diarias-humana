"use client";

import { useMemo, useState } from "react";
import { acaoMarcarPagas } from "@/actions/pagamentos";
import { formatarBRL } from "@/domain/money";
import type { LinhaPagamento } from "@/server/consultas";
import { DataBR } from "./DataBR";
import { StatusBadge } from "./StatusBadge";

export function TabelaPagamentos({
  linhas,
  podePagar,
  voltar,
  hoje,
}: {
  linhas: LinhaPagamento[];
  podePagar: boolean;
  voltar: string;
  hoje: string;
}) {
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const aPagar = linhas.filter((linha) => linha.status === "A_PAGAR");
  const soma = useMemo(
    () => linhas.filter((linha) => selecionados.includes(linha.id)).reduce((total, linha) => total + linha.totalCentavos, 0),
    [linhas, selecionados],
  );
  function alternar(id: string) {
    setSelecionados((atual) => (atual.includes(id) ? atual.filter((item) => item !== id) : [...atual, id]));
  }

  return (
    <form action={acaoMarcarPagas}>
      <input type="hidden" name="voltar" value={voltar} />
      {selecionados.map((id) => (
        <input key={id} type="hidden" name="ids" value={id} />
      ))}

      {podePagar ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => setSelecionados(selecionados.length === aPagar.length ? [] : aPagar.map((linha) => linha.id))}
          >
            {selecionados.length === aPagar.length && aPagar.length > 0 ? "Limpar seleção" : "Selecionar a pagar"}
          </button>
          <span className="text-sm text-muted">{selecionados.length} selecionada(s)</span>
        </div>
      ) : null}

      {podePagar ? (
        <div className="mb-4 flex flex-col gap-3 rounded-3xl border border-line bg-card p-3 sm:flex-row sm:items-end sm:justify-between">
          <label>
            <span className="rotulo">Data do pagamento</span>
            <DataBR name="dataPagamento" iso={hoje} obrigatorio />
          </label>
          <div className="text-sm sm:text-right">
            <p>
              Seleção: <strong>{formatarBRL(soma)}</strong>
            </p>
            <button className="btn btn-primary mt-2 w-full sm:w-auto" type="submit" disabled={selecionados.length === 0} data-testid="btn-pagar-lote">
              Marcar como pagas
            </button>
          </div>
        </div>
      ) : null}

      <div className="space-y-3 md:hidden">
        {linhas.map((linha) => (
          <article key={linha.id} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                {podePagar && linha.status === "A_PAGAR" ? (
                  <label className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={selecionados.includes(linha.id)} onChange={() => alternar(linha.id)} />
                    Selecionar
                  </label>
                ) : null}
                <h2 className="font-semibold">{linha.diarista}</h2>
                <p className="text-sm text-muted">{linha.posto}</p>
              </div>
              <StatusBadge status={linha.status} />
            </div>
            <p className="mt-3 text-sm">{linha.periodo}</p>
            <p className="font-display text-2xl">{formatarBRL(linha.totalCentavos)}</p>
            <p className="mt-1 break-all text-sm">Pix: {linha.chavePix}</p>
            <p className="text-sm text-muted">
              {linha.banco} · {linha.cpf}
            </p>
            <p className="mt-1 text-sm">{linha.atestado === "Não se aplica" ? linha.motivo : `Atestado: ${linha.atestado}`}</p>
            {linha.rotuloPagamento ? (
              <p className="mt-2 text-sm font-semibold text-pine">
                {linha.rotuloPagamento}
                {linha.pagoPor ? ` · ${linha.pagoPor}` : ""}
              </p>
            ) : null}
          </article>
        ))}
      </div>

      <div className="card hidden overflow-x-auto md:block">
        <table className="tabela">
          <thead>
            <tr>
              {podePagar ? <th /> : null}
              <th>Diarista</th>
              <th>Pix / banco</th>
              <th>Posto</th>
              <th>Período</th>
              <th>Total</th>
              <th>Atestado</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => (
              <tr key={linha.id}>
                {podePagar ? (
                  <td>
                    {linha.status === "A_PAGAR" ? (
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${linha.diarista}`}
                        checked={selecionados.includes(linha.id)}
                        onChange={() => alternar(linha.id)}
                      />
                    ) : null}
                  </td>
                ) : null}
                <td>
                  <a className="font-semibold underline decoration-line underline-offset-2" href={`/diarias/${linha.id}`}>
                    {linha.diarista}
                  </a>
                  <p className="text-xs text-muted">{linha.cpf}</p>
                </td>
                <td>
                  <p className="whitespace-nowrap text-xs">{linha.chavePix}</p>
                  <p className="text-xs text-muted">{linha.banco}</p>
                </td>
                <td>{linha.posto}</td>
                <td>{linha.periodo}</td>
                <td className="whitespace-nowrap font-semibold">{formatarBRL(linha.totalCentavos)}</td>
                <td>{linha.atestado}</td>
                <td>
                  <StatusBadge status={linha.status} />
                  {linha.rotuloPagamento ? (
                    <p className="mt-1 text-xs font-semibold text-pine">
                      {linha.rotuloPagamento}
                      {linha.pagoPor ? ` · ${linha.pagoPor}` : ""}
                    </p>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

    </form>
  );
}
