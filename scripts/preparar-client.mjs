import { carregarEnv, garantirDatabaseUrl, garantirUrlDireta, provedorBanco, schemaAtivo } from "./carregar-env.mjs";
import { rodarPrisma } from "./prisma-cli.mjs";

carregarEnv();
garantirDatabaseUrl();
if (provedorBanco() === "postgresql") garantirUrlDireta();
rodarPrisma(["generate"], schemaAtivo());
