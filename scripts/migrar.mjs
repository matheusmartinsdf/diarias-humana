import { carregarEnv, garantirDatabaseUrl, schemaAtivo } from "./carregar-env.mjs";
import { rodarPrisma } from "./prisma-cli.mjs";

carregarEnv();
garantirDatabaseUrl();
const schema = schemaAtivo();
rodarPrisma(["generate"], schema);
rodarPrisma(["migrate", "deploy"], schema);
