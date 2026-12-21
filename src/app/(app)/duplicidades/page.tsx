import Link from "next/link";
import { ROTULO_CONFLITO } from "@/domain/duplicates";
import { formatarCpf } from "@/domain/cpf";
import { formatarDataBR } from "@/domain/dates";
import { exigirUsuario } from "@/lib/auth";
import { listarDuplicidades } from "@/server/consultas";

export const metadata = { title: "Duplicidades" };

export default async function DuplicidadesPage() {
  const usuario = await exigirUsuario();
  const pares = await listarDuplicidades(usuario);
  return (
    <div>
      <h1 className="font-display text-4xl">Duplicidades</h1>
      <p className="mt-1 max-w-2xl text-muted">
        Exata: mesmo CPF, mesma data e mesmo posto. Também aparecem a mesma pessoa em postos diferentes e dois diaristas no mesmo posto e dia.
      </p>
      <div className="mt-4 space-y-3">
        {pares.map((par) => (
          <article
            key={`${par.diariaA}-${par.diariaB}-${par.tipo}`}
            className={`card p-4 ${par.tipo === "EXATO" ? "border-danger/40" : ""}`}
            data-testid={`par-${par.tipo}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`text-sm font-bold ${par.tipo === "EXATO" ? "text-danger" : "text-gold"}`}>{ROTULO_CONFLITO[par.tipo]}</p>
              {par.override ? <span className="rounded-full bg-gold-soft px-2.5 py-1 text-xs font-bold text-gold">Exceção autorizada</span> : null}
            </div>
            <p className="mt-2 font-semibold">
              {par.nomeA} ({formatarCpf(par.cpfA)}) · {par.postoA}
            </p>
            <p className="text-sm text-muted">
              e {par.nomeB} ({formatarCpf(par.cpfB)}) · {par.postoB}
            </p>
            <p className="mt-2 text-sm">{par.datas.map(formatarDataBR).join(", ")}</p>
            <div className="mt-3 flex gap-3 text-sm font-semibold">
              {par.podeAbrirA ? (
                <Link className="underline" href={`/diarias/${par.diariaA}`}>
                  Abrir primeiro
                </Link>
              ) : null}
              {par.podeAbrirB ? (
                <Link className="underline" href={`/diarias/${par.diariaB}`}>
                  Abrir segundo
                </Link>
              ) : null}
            </div>
          </article>
        ))}
        {pares.length === 0 ? <p className="text-sm text-muted">Nenhuma sobreposição em aberto.</p> : null}
      </div>
    </div>
  );
}
