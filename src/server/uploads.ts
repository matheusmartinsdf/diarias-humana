import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { extensaoDoMime } from "@/domain/lancamento";

export function diretorioUploads(): string {
  const relativo = process.env.UPLOAD_DIR || "data/uploads";
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), relativo);
}

export async function salvarUpload(buffer: Buffer, mime: string): Promise<string> {
  const extensao = extensaoDoMime(mime);
  if (!extensao) throw new Error("Tipo de arquivo inválido");
  const arquivo = `${randomUUID()}${extensao}`;
  const diretorio = diretorioUploads();
  await fs.mkdir(diretorio, { recursive: true });
  await fs.writeFile(path.join(/*turbopackIgnore: true*/ diretorio, arquivo), buffer);
  return arquivo;
}

export function caminhoAnexo(arquivo: string): string {
  if (!/^[a-zA-Z0-9._-]+$/.test(arquivo)) throw new Error("Arquivo inválido");
  const diretorio = diretorioUploads();
  const completo = path.resolve(/*turbopackIgnore: true*/ diretorio, arquivo);
  if (completo !== path.join(/*turbopackIgnore: true*/ diretorio, arquivo)) throw new Error("Arquivo inválido");
  return completo;
}

export async function removerUpload(arquivo: string) {
  try {
    await fs.unlink(caminhoAnexo(arquivo));
  } catch {
    // Arquivo já ausente.
  }
}
