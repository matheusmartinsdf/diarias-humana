-- AlterTable
ALTER TABLE "Anexo" ADD COLUMN "conteudo" BLOB;

-- CreateTable
CREATE TABLE "Config" (
    "chave" TEXT NOT NULL PRIMARY KEY,
    "valor" TEXT NOT NULL
);
