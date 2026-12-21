import { spawnSync } from "node:child_process";
import path from "node:path";
import { carregarEnv, garantirDatabaseUrl, schemaAtivo } from "./carregar-env.mjs";
import { rodarPrisma } from "./prisma-cli.mjs";

carregarEnv();
garantirDatabaseUrl();
const schema = schemaAtivo();
rodarPrisma(["generate"], schema);
rodarPrisma(["migrate", "deploy"], schema);

const tsx = path.resolve(process.cwd(), "node_modules/tsx/dist/cli.mjs");
const resultado = spawnSync(process.execPath, [tsx, "prisma/seed.ts", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: process.env,
});
process.exit(resultado.status ?? 1);
