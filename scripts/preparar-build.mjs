import { spawnSync } from "node:child_process";
import path from "node:path";
import {
  carregarEnv,
  garantirDatabaseUrl,
  garantirUrlDireta,
  provedorBanco,
  schemaAtivo,
} from "./carregar-env.mjs";
import { rodarPrisma } from "./prisma-cli.mjs";

carregarEnv();

if (process.env.VERCEL && provedorBanco() !== "postgresql") {
  throw new Error("Na Vercel, defina DATABASE_URL com a conexão do Neon Postgres.");
}

garantirDatabaseUrl();
const schema = schemaAtivo();
rodarPrisma(["generate"], schema);

if (provedorBanco() === "postgresql") {
  garantirUrlDireta();
  rodarPrisma(["migrate", "deploy"], "prisma/postgres/schema.prisma");
  const tsx = path.resolve(process.cwd(), "node_modules/tsx/dist/cli.mjs");
  const preparo = spawnSync(process.execPath, [tsx, "scripts/preparar-dados.ts"], {
    stdio: "inherit",
    env: process.env,
  });
  if (preparo.status !== 0) {
    throw new Error("Falha ao preparar contas e SESSION_SECRET no Postgres.");
  }
}
