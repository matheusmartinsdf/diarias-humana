import { redirect } from "next/navigation";
import { DiariaForm } from "@/components/DiariaForm";
import { pode } from "@/domain/permissions";
import { exigirUsuario } from "@/lib/auth";
import { listarSupervisores } from "@/server/consultas";

export const metadata = { title: "Novo lançamento" };

export default async function NovaDiariaPage() {
  const usuario = await exigirUsuario();
  if (!pode(usuario.papel, "diaria.criar")) redirect("/painel?erro=" + encodeURIComponent("Você não pode lançar diárias."));
  const supervisores = await listarSupervisores();
  return (
    <DiariaForm
      titulo="Novo lançamento"
      descricao="O supervisor pede no WhatsApp. Aqui a Eliane registra, no lugar da planilha. O lançamento já sai como a pagar, e Solicitado por é quem postou no grupo."
      supervisores={supervisores}
      usuario={usuario}
    />
  );
}
