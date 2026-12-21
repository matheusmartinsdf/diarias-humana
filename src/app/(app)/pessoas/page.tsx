import Link from "next/link";
import { formatarCpf } from "@/domain/cpf";
import { pode } from "@/domain/permissions";
import { exigirUsuario } from "@/lib/auth";
import { textoParam } from "@/lib/params";
import { listarPessoas } from "@/server/consultas";

export const metadata = { title: "Pessoas" };

export default async function PessoasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const usuario = await exigirUsuario();
  const sp = await searchParams;
  const q = textoParam(sp.q);
  const pessoas = await listarPessoas(q);
  const completa = pode(usuario.papel, "pessoa.ver.completa");
  return (
    <div>
      <h1 className="font-display text-4xl">Pessoas</h1>
      <p className="mt-1 text-muted">Diaristas que recebem e funcionários cobertos pelas ausências.</p>
      <form className="mt-4 flex gap-2" method="get">
        <input className="campo" name="q" defaultValue={q} placeholder="Nome ou CPF" aria-label="Buscar pessoa" />
        <button className="btn btn-primary" type="submit">
          Buscar
        </button>
      </form>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {pessoas.map((pessoa) => (
          <Link key={pessoa.id} href={`/pessoas/${pessoa.id}`} className="card block p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{pessoa.nome}</h2>
                <p className="text-sm text-muted">{pessoa.cpf ? formatarCpf(pessoa.cpf) : "Sem CPF"}</p>
              </div>
              <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-bold">{pessoa.tipo === "DIARISTA" ? "Diarista" : "Funcionário"}</span>
            </div>
            <p className="mt-3 text-sm text-muted">
              {pessoa._count.diarias} diária(s) {pessoa.tipo === "FUNCIONARIO" ? "" : "recebidas"}
              {pessoa._count.ausencias ? ` · ${pessoa._count.ausencias} cobertura(s)` : ""}
            </p>
            {completa && pessoa.chavePix ? <p className="mt-1 truncate text-sm">{pessoa.chavePix}</p> : null}
          </Link>
        ))}
      </div>
      {pessoas.length === 0 ? <p className="mt-6 text-sm text-muted">Nenhuma pessoa encontrada.</p> : null}
    </div>
  );
}
