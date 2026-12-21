import { prisma } from "./prisma";

const globalSegredo = globalThis as unknown as { humanaSegredoSessao?: string };

export async function segredoSessao(): Promise<string> {
  const daEnv = process.env.SESSION_SECRET;
  if (daEnv && daEnv.length >= 16) return daEnv;
  if (globalSegredo.humanaSegredoSessao) return globalSegredo.humanaSegredoSessao;

  const gravado = await prisma.config.findUnique({ where: { chave: "SESSION_SECRET" } });
  if (gravado?.valor && gravado.valor.length >= 16) {
    globalSegredo.humanaSegredoSessao = gravado.valor;
    return gravado.valor;
  }

  if (process.env.NODE_ENV !== "production") {
    return "dev-only-humana-diarias-session-secret-2026";
  }
  throw new Error("Defina SESSION_SECRET ou grave o segredo na tabela Config.");
}
