import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { carregarEnv, garantirDatabaseUrl, schemaAtivo } from "./carregar-env.mjs";
import { rodarPrisma } from "./prisma-cli.mjs";

carregarEnv();
garantirDatabaseUrl();
const schema = schemaAtivo();
rodarPrisma(["generate"], schema);
rodarPrisma(["migrate", "deploy"], schema);

const tsx = path.resolve(process.cwd(), "node_modules/tsx/dist/cli.mjs");
const preparo = spawnSync(process.execPath, [tsx, "scripts/preparar-dados.ts"], {
  stdio: "inherit",
  env: process.env,
});
if (preparo.status !== 0) {
  process.exit(preparo.status ?? 1);
}
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 16) {
  const arquivoSegredo = path.resolve(process.cwd(), "data", "session-secret");
  process.env.SESSION_SECRET = fs.readFileSync(arquivoSegredo, "utf8").trim();
}

const porta = process.env.PORT || "3000";
const next = path.resolve(process.cwd(), "node_modules/next/dist/bin/next");
const servidor = spawn(process.execPath, [next, "start", "-H", "0.0.0.0", "-p", porta], {
  stdio: "inherit",
  env: process.env,
});

for (const sinal of ["SIGINT", "SIGTERM"]) {
  process.on(sinal, () => servidor.kill(sinal));
}
servidor.on("exit", (codigo) => process.exit(codigo ?? 0));
