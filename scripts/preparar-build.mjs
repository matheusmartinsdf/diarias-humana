import { carregarEnv, garantirDatabaseUrl, schemaAtivo } from "./carregar-env.mjs";
import { rodarPrisma } from "./prisma-cli.mjs";

carregarEnv();
garantirDatabaseUrl();
rodarPrisma(["generate"], schemaAtivo());
