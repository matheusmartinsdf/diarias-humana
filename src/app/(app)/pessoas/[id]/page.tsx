import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { formatarCpf } from "@/domain/cpf";
import { formatarPeriodo } from "@/domain/dates";
import { formatarBRL } from "@/domain/money";
import { exigirUsuario } from "@/lib/auth";
import { obterPessoa } from "@/server/consultas";

export const metadata = { title: "Pessoa" };

function LinhaHistorico({
  id,
  posto,
  periodo,
  motivo,
  status,
  total,
}: {
  id: string;
  posto: string;
  periodo: string;
  motivo: string;
  status: string;
  total: number;
}) {
  return (
    <Link href={`/diarias/${id}`} className="card flex items-center justify-between gap-3 p-4">
      <span>
        <span className="block font-semibold">{posto}</span>
        <span className="block text-sm text-muted">
          {periodo} · {motivo}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <StatusBadge status={status} />
        <span className="mt-1 block whitespace-nowrap text-sm font-semibold">{formatarBRL(total)}</span>
      </span>
    </Link>
  );
}

export default async function PessoaPage({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  const ficha = await obterPessoa(usuario, id);
  if (!ficha) notFound();
  const { pessoa, diarias, ausencias, completa, totais } = ficha;

  return (
    <div>
      <p className="text-sm font-semibold text-terra">{pessoa.tipo === "DIARISTA" ? "Diarista" : "Funcionário"}</p>
      <h1 className="font-display text-4xl">{pessoa.nome}</h1>
      <p className="mt-1 text-muted">{pessoa.cpf ? formatarCpf(pessoa.cpf) : "Cadastro sem CPF"}</p>
      {completa || pessoa.tipo === "DIARISTA" ? (
        <p className="mt-2 text-sm">
          {pessoa.banco || "Banco não informado"} · <span className="break-all">{pessoa.chavePix || "sem Pix"}</span>
        </p>
      ) : null}

      {pessoa.tipo === "DIARISTA" ? (
        <section className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <article className="card p-3">
            <p className="text-xs font-bold uppercase text-muted">Pago</p>
            <p className="mt-1 font-display text-2xl">{formatarBRL(totais.pago)}</p>
          </article>
          <article className="card p-3">
            <p className="text-xs font-bold uppercase text-muted">A pagar</p>
            <p className="mt-1 font-display text-2xl">{formatarBRL(totais.aPagar)}</p>
          </article>
          <article className="card p-3">
            <p className="text-xs font-bold uppercase text-muted">Geral</p>
            <p className="mt-1 font-display text-2xl">{formatarBRL(totais.geral)}</p>
          </article>
        </section>
      ) : null}

      <h2 className="mt-8 font-display text-2xl">{pessoa.tipo === "DIARISTA" ? "Diárias" : "Coberturas em que esteve ausente"}</h2>
      <div className="mt-3 space-y-2">
        {pessoa.tipo === "DIARISTA"
          ? diarias.map((diaria) => (
              <LinhaHistorico
                key={diaria.id}
                id={diaria.id}
                posto={diaria.posto}
                periodo={formatarPeriodo(diaria.dataInicial, diaria.dataFinal)}
                motivo={diaria.motivo}
                status={diaria.status}
                total={diaria.totalCentavos}
              />
            ))
          : ausencias.map((diaria) => (
              <LinhaHistorico
                key={diaria.id}
                id={diaria.id}
                posto={diaria.posto}
                periodo={formatarPeriodo(diaria.dataInicial, diaria.dataFinal)}
                motivo={`${diaria.motivo} · coberta por ${diaria.pessoa.nome}`}
                status={diaria.status}
                total={diaria.totalCentavos}
              />
            ))}
        {(pessoa.tipo === "DIARISTA" ? diarias : ausencias).length === 0 ? (
          <p className="text-sm text-muted">Nenhum lançamento visível para o seu perfil.</p>
        ) : null}
      </div>

      {pessoa.tipo === "DIARISTA" && ausencias.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-display text-2xl">Também aparece como ausente</h2>
          <ul className="mt-3 space-y-2">
            {ausencias.map((diaria) => (
              <li key={diaria.id}>
                <Link className="underline" href={`/diarias/${diaria.id}`}>
                  {formatarPeriodo(diaria.dataInicial, diaria.dataFinal)} · {diaria.posto}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
