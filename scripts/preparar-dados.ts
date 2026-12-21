import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { CONTAS_DEMO, SENHA_DEMO } from "../src/lib/contas-demo";

const prisma = new PrismaClient();

async function garantirSegredo() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const atual = await prisma.config.findUnique({ where: { chave: "SESSION_SECRET" } });
  if (atual && atual.valor.length >= 16) return atual.valor;
  const valor = randomBytes(32).toString("hex");
  await prisma.config.upsert({
    where: { chave: "SESSION_SECRET" },
    update: { valor },
    create: { chave: "SESSION_SECRET", valor },
  });
  return valor;
}

async function garantirContas() {
  const total = await prisma.user.count();
  if (total > 0) return;
  const senhaHash = await bcrypt.hash(SENHA_DEMO, 10);
  for (const conta of CONTAS_DEMO) {
    await prisma.user.create({
      data: {
        nome: conta.nome,
        email: conta.email,
        senhaHash,
        papel: conta.papel,
      },
    });
  }
  console.log("Contas de acesso criadas para o grupo.");
}

async function recuperarAnexos() {
  const pasta = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "data/uploads");
  const anexos = await prisma.anexo.findMany({
    where: { conteudo: null },
    select: { id: true, arquivo: true },
  });
  for (const anexo of anexos) {
    if (!/^[a-zA-Z0-9._-]+$/.test(anexo.arquivo)) continue;
    try {
      const conteudo = await fs.readFile(path.join(pasta, anexo.arquivo));
      await prisma.anexo.update({ where: { id: anexo.id }, data: { conteudo } });
    } catch {
      // O arquivo antigo pode não estar mais no disco. O registro continua visível.
    }
  }
}

async function main() {
  const segredo = await garantirSegredo();
  await garantirContas();
  await recuperarAnexos();
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 16) {
    const destino = path.resolve(process.cwd(), "data", "session-secret");
    await fs.mkdir(path.dirname(destino), { recursive: true });
    await fs.writeFile(destino, segredo, { mode: 0o600 });
  }
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
