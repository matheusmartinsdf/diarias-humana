import type { Cobertura } from "@/domain/duplicates";
import { prisma } from "@/lib/prisma";

export async function coberturasEntre(de: string, ate: string): Promise<Cobertura[]> {
  const dias = await prisma.diariaDia.findMany({
    where: { data: { gte: de, lte: ate } },
    include: { diaria: { include: { pessoa: true } } },
  });
  const mapa = new Map<string, Cobertura>();
  for (const dia of dias) {
    const diaria = dia.diaria;
    const atual = mapa.get(diaria.id);
    if (atual) {
      atual.datas.push(dia.data);
      continue;
    }
    mapa.set(diaria.id, {
      diariaId: diaria.id,
      cpf: diaria.pessoa.cpf ?? "",
      posto: diaria.posto,
      pessoaNome: diaria.pessoa.nome,
      datas: [dia.data],
      dataInicial: diaria.dataInicial,
      dataFinal: diaria.dataFinal,
      status: diaria.status,
      override: Boolean(diaria.overrideJustificativa),
    });
  }
  return [...mapa.values()];
}
