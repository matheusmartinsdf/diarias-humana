import { ROTULO_PAPEL, type Papel } from "@/domain/permissions";
import { formatarDataHoraSP } from "@/domain/dates";
import { exigirPapeis } from "@/lib/auth";
import { textoParam } from "@/lib/params";
import { lerResumo } from "@/server/audit";
import { listarAuditoria } from "@/server/consultas";

export const metadata = { title: "Auditoria" };

const ROTULO_ACAO: Record<string, string> = {
  LOGIN: "Entrada",
  CRIAR_DIARIA: "Lançamento",
  EDITAR_DIARIA: "Edição",
  APROVAR_DIARIA: "Aprovação",
  RECUSAR_DIARIA: "Recusa",
  CANCELAR_DIARIA: "Cancelamento",
  PAGAR_DIARIA: "Pagamento",
  ESTORNAR_PAGAMENTO: "Estorno",
  OVERRIDE_DUPLICIDADE: "Exceção de duplicidade",
  ANEXAR_ATESTADO: "Anexo",
  REVISAR_ATESTADO: "Revisão de atestado",
  CRIAR_PESSOA: "Cadastro",
  ATUALIZAR_PESSOA: "Atualização de cadastro",
};

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirPapeis(["DP", "CEO"]);
  const sp = await searchParams;
  const q = textoParam(sp.q);
  const eventos = await listarAuditoria(q);
  return (
    <div>
      <h1 className="font-display text-4xl">Auditoria</h1>
      <p className="mt-1 text-muted">Quem lançou, alterou, autorizou exceção, revisou atestado ou marcou o pagamento.</p>
      <form className="mt-4 flex gap-2" method="get">
        <input className="campo" name="q" defaultValue={q} placeholder="Nome, ação ou trecho" aria-label="Filtrar auditoria" />
        <button className="btn btn-primary" type="submit">
          Filtrar
        </button>
      </form>
      <ol className="mt-4 space-y-3">
        {eventos.map((evento) => (
          <li key={evento.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-terra">{ROTULO_ACAO[evento.acao] ?? evento.acao}</p>
              <p className="text-xs text-muted">{formatarDataHoraSP(evento.createdAt)}</p>
            </div>
            <p className="mt-2 text-sm">{lerResumo(evento.detalhes)}</p>
            <p className="mt-1 text-xs text-muted">
              {evento.actor?.nome ?? "Sistema"}
              {evento.actor && evento.actor.papel in ROTULO_PAPEL ? ` · ${ROTULO_PAPEL[evento.actor.papel as Papel]}` : ""}
            </p>
          </li>
        ))}
      </ol>
      {eventos.length === 0 ? <p className="mt-6 text-sm text-muted">Nenhum evento encontrado.</p> : null}
    </div>
  );
}
