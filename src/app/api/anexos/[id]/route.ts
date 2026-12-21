import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { obterUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { podeVerDiaria } from "@/domain/permissions";
import { caminhoAnexo } from "@/server/uploads";

export const runtime = "nodejs";

type Contexto = { params: Promise<{ id: string }> };

async function bytesDoAnexo(arquivo: string, conteudo: Uint8Array | null) {
  if (conteudo && conteudo.byteLength > 0) return Buffer.from(conteudo);
  return fs.readFile(caminhoAnexo(arquivo));
}

export async function GET(request: Request, contexto: Contexto) {
  const usuario = await obterUsuario();
  if (!usuario) return new NextResponse("Não autorizado", { status: 401 });
  const { id } = await contexto.params;
  const anexo = await prisma.anexo.findUnique({
    where: { id },
    select: {
      arquivo: true,
      conteudo: true,
      mimeType: true,
      nomeOriginal: true,
      diaria: { select: { solicitanteId: true, criadoPorId: true } },
    },
  });
  if (!anexo || !podeVerDiaria(usuario.papel, usuario.id, anexo.diaria)) {
    return new NextResponse("Não encontrado", { status: 404 });
  }
  let dados: Buffer;
  try {
    dados = await bytesDoAnexo(anexo.arquivo, anexo.conteudo);
  } catch {
    return new NextResponse("Arquivo do atestado não encontrado", { status: 404 });
  }
  const download = new URL(request.url).searchParams.get("download") === "1";
  const nome = anexo.nomeOriginal.replace(/["\r\n]/g, "") || "atestado";
  return new NextResponse(new Uint8Array(dados), {
    headers: {
      "Content-Type": anexo.mimeType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${nome}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
