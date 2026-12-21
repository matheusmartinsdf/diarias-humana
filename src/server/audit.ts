import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Cliente = PrismaClient | Prisma.TransactionClient;

export async function registrar(
  cliente: Cliente,
  actorId: string | null,
  acao: string,
  entidade: string,
  entidadeId: string | null,
  detalhes: Record<string, unknown>,
) {
  await cliente.auditLog.create({
    data: {
      actorId,
      acao,
      entidade,
      entidadeId,
      detalhes: JSON.stringify(detalhes),
    },
  });
}

export async function registrarSolto(
  actorId: string | null,
  acao: string,
  entidade: string,
  entidadeId: string | null,
  detalhes: Record<string, unknown>,
) {
  await registrar(prisma, actorId, acao, entidade, entidadeId, detalhes);
}

export function lerResumo(detalhes: string): string {
  try {
    const objeto = JSON.parse(detalhes) as { resumo?: unknown };
    if (typeof objeto.resumo === "string" && objeto.resumo.trim()) return objeto.resumo;
  } catch {
    return detalhes;
  }
  return detalhes;
}
