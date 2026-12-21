-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pessoa" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cpf" TEXT,
    "banco" TEXT NOT NULL DEFAULT '',
    "chavePix" TEXT NOT NULL DEFAULT '',
    "telefone" TEXT,
    "tipo" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pessoa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Diaria" (
    "id" TEXT NOT NULL,
    "dataInicial" TEXT NOT NULL,
    "dataFinal" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "valorDiaCentavos" INTEGER NOT NULL,
    "totalCentavos" INTEGER NOT NULL,
    "totalJustificativa" TEXT,
    "solicitanteId" TEXT NOT NULL,
    "posto" TEXT NOT NULL,
    "motivo" TEXT NOT NULL,
    "exigeAtestado" BOOLEAN NOT NULL DEFAULT false,
    "nomeAusente" TEXT,
    "ausenteId" TEXT,
    "funcao" TEXT NOT NULL,
    "pessoaId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "dataPagamento" TEXT,
    "pagoPorId" TEXT,
    "pagoEm" TIMESTAMP(3),
    "atestadoValidade" TEXT NOT NULL,
    "atestadoNotas" TEXT,
    "overrideJustificativa" TEXT,
    "overridePorId" TEXT,
    "overrideEm" TIMESTAMP(3),
    "observacao" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Diaria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiariaDia" (
    "id" TEXT NOT NULL,
    "diariaId" TEXT NOT NULL,
    "data" TEXT NOT NULL,

    CONSTRAINT "DiariaDia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Anexo" (
    "id" TEXT NOT NULL,
    "diariaId" TEXT NOT NULL,
    "nomeOriginal" TEXT NOT NULL,
    "arquivo" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "conteudo" BYTEA,
    "enviadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Anexo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Config" (
    "chave" TEXT NOT NULL,
    "valor" TEXT NOT NULL,

    CONSTRAINT "Config_pkey" PRIMARY KEY ("chave")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "acao" TEXT NOT NULL,
    "entidade" TEXT NOT NULL,
    "entidadeId" TEXT,
    "detalhes" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Pessoa_cpf_key" ON "Pessoa"("cpf");

-- CreateIndex
CREATE INDEX "Diaria_status_idx" ON "Diaria"("status");

-- CreateIndex
CREATE INDEX "Diaria_dataInicial_idx" ON "Diaria"("dataInicial");

-- CreateIndex
CREATE INDEX "Diaria_dataFinal_idx" ON "Diaria"("dataFinal");

-- CreateIndex
CREATE INDEX "Diaria_pessoaId_idx" ON "Diaria"("pessoaId");

-- CreateIndex
CREATE INDEX "Diaria_solicitanteId_idx" ON "Diaria"("solicitanteId");

-- CreateIndex
CREATE INDEX "Diaria_posto_idx" ON "Diaria"("posto");

-- CreateIndex
CREATE INDEX "Diaria_exigeAtestado_idx" ON "Diaria"("exigeAtestado");

-- CreateIndex
CREATE INDEX "DiariaDia_data_idx" ON "DiariaDia"("data");

-- CreateIndex
CREATE UNIQUE INDEX "DiariaDia_diariaId_data_key" ON "DiariaDia"("diariaId", "data");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entidade_entidadeId_idx" ON "AuditLog"("entidade", "entidadeId");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- AddForeignKey
ALTER TABLE "Diaria" ADD CONSTRAINT "Diaria_solicitanteId_fkey" FOREIGN KEY ("solicitanteId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diaria" ADD CONSTRAINT "Diaria_ausenteId_fkey" FOREIGN KEY ("ausenteId") REFERENCES "Pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diaria" ADD CONSTRAINT "Diaria_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "Pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diaria" ADD CONSTRAINT "Diaria_pagoPorId_fkey" FOREIGN KEY ("pagoPorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diaria" ADD CONSTRAINT "Diaria_overridePorId_fkey" FOREIGN KEY ("overridePorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diaria" ADD CONSTRAINT "Diaria_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiariaDia" ADD CONSTRAINT "DiariaDia_diariaId_fkey" FOREIGN KEY ("diariaId") REFERENCES "Diaria"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anexo" ADD CONSTRAINT "Anexo_diariaId_fkey" FOREIGN KEY ("diariaId") REFERENCES "Diaria"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anexo" ADD CONSTRAINT "Anexo_enviadoPorId_fkey" FOREIGN KEY ("enviadoPorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

