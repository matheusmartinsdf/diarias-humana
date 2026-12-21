import { notFound, redirect } from "next/navigation";
import { DiariaForm } from "@/components/DiariaForm";
import { formatarCpf } from "@/domain/cpf";
import { podeEditarDiaria } from "@/domain/permissions";
import { exigirUsuario } from "@/lib/auth";
import { listarSupervisores, obterDiaria } from "@/server/consultas";

export const metadata = { title: "Editar diária" };

function reais(centavos: number) {
  return `${Math.floor(centavos / 100)},${String(centavos % 100).padStart(2, "0")}`;
}

export default async function EditarDiariaPage({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  const carregada = await obterDiaria(usuario, id);
  if (!carregada) notFound();
  if (!podeEditarDiaria(usuario.papel, usuario.id, carregada.diaria)) {
    redirect(`/diarias/${id}?erro=${encodeURIComponent("Este lançamento não pode mais ser editado.")}`);
  }
  const diaria = carregada.diaria;
  const supervisores = await listarSupervisores();
  return (
    <DiariaForm
      titulo="Editar lançamento"
      descricao="A duplicidade e o atestado são conferidos de novo ao salvar."
      supervisores={supervisores}
      usuario={usuario}
      iniciais={{
        id: diaria.id,
        dataInicial: diaria.dataInicial,
        dataFinal: diaria.dataFinal,
        valorDia: reais(diaria.valorDiaCentavos),
        ajustarTotal: Boolean(diaria.totalJustificativa),
        total: reais(diaria.totalCentavos),
        totalJustificativa: diaria.totalJustificativa ?? "",
        solicitanteId: diaria.solicitanteId,
        posto: diaria.posto,
        motivo: diaria.motivo,
        nomeAusente: diaria.nomeAusente ?? "",
        funcao: diaria.funcao,
        nomeDiarista: diaria.pessoa.nome,
        cpf: diaria.pessoa.cpf ? formatarCpf(diaria.pessoa.cpf) : "",
        banco: diaria.pessoa.banco,
        chavePix: diaria.pessoa.chavePix,
        observacao: diaria.observacao ?? "",
        overrideJustificativa: diaria.overrideJustificativa ?? "",
        anexosExistentes: diaria.anexos.length,
      }}
    />
  );
}
