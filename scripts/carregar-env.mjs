import fs from "node:fs";
import path from "node:path";

export function arquivoEnvPedido(argv = process.argv) {
  const junto = argv.find((item) => item.startsWith("--env-file="));
  if (junto) return junto.slice("--env-file=".length);
  const indice = argv.indexOf("--env-file");
  if (indice >= 0 && argv[indice + 1]) return argv[indice + 1];
  return null;
}

export function carregarEnv(argv = process.argv) {
  const pedido = arquivoEnvPedido(argv);
  const arquivo = pedido ?? ".env";
  const caminho = path.resolve(process.cwd(), arquivo);
  if (!fs.existsSync(caminho)) {
    if (pedido) throw new Error(`Arquivo de ambiente não encontrado: ${arquivo}`);
    return;
  }
  const texto = fs.readFileSync(caminho, "utf8");
  for (const linha of texto.split(/\r?\n/)) {
    const limpa = linha.trim();
    if (!limpa || limpa.startsWith("#")) continue;
    const corte = limpa.indexOf("=");
    if (corte < 1) continue;
    const chave = limpa.slice(0, corte).trim();
    let valor = limpa.slice(corte + 1).trim();
    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith("'") && valor.endsWith("'"))
    ) {
      valor = valor.slice(1, -1);
    }
    if (process.env[chave] === undefined) process.env[chave] = valor;
  }
}

export function garantirDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const banco = path.resolve(process.cwd(), "data", "humana.db");
  fs.mkdirSync(path.dirname(banco), { recursive: true });
  process.env.DATABASE_URL = `file:${banco}`;
  return process.env.DATABASE_URL;
}

export function provedorBanco(url = process.env.DATABASE_URL ?? "") {
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) return "postgresql";
  return "sqlite";
}

export function garantirUrlDireta() {
  if (!process.env.DIRECT_URL && process.env.DATABASE_URL) {
    process.env.DIRECT_URL = process.env.DATABASE_URL;
  }
}

export function sincronizarSchemaPostgres() {
  const origem = fs.readFileSync(path.resolve(process.cwd(), "prisma/schema.prisma"), "utf8");
  const destino = origem
    .replace('provider = "sqlite"', 'provider = "postgresql"')
    .replace('url      = env("DATABASE_URL")', 'url       = env("DATABASE_URL")\n  directUrl = env("DIRECT_URL")');
  const pasta = path.resolve(process.cwd(), "prisma/postgres");
  fs.mkdirSync(pasta, { recursive: true });
  fs.writeFileSync(path.join(pasta, "schema.prisma"), destino);
}

export function schemaAtivo() {
  if (provedorBanco() === "postgresql") {
    garantirUrlDireta();
    sincronizarSchemaPostgres();
    return "prisma/postgres/schema.prisma";
  }
  return "prisma/schema.prisma";
}
