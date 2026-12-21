export const COOKIE_SESSAO = "humana_sessao";

export type PayloadSessao = { uid: string; exp: number };

function bytesParaB64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64UrlParaBytes(valor: string): Uint8Array<ArrayBuffer> {
  const complemento = valor.length % 4 === 0 ? "" : "=".repeat(4 - (valor.length % 4));
  const base64 = valor.replace(/-/g, "+").replace(/_/g, "/") + complemento;
  const binario = atob(base64);
  const buffer = new ArrayBuffer(binario.length);
  const saida = new Uint8Array(buffer);
  for (let indice = 0; indice < binario.length; indice += 1) saida[indice] = binario.charCodeAt(indice);
  return saida;
}

async function chave(segredo: string) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function assinarSessao(payload: PayloadSessao, segredo: string): Promise<string> {
  const corpo = bytesParaB64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const mac = await crypto.subtle.sign("HMAC", await chave(segredo), new TextEncoder().encode(corpo));
  return `${corpo}.${bytesParaB64Url(new Uint8Array(mac))}`;
}

export async function lerSessao(token: string | undefined, segredo: string): Promise<PayloadSessao | null> {
  if (!token) return null;
  const partes = token.split(".");
  if (partes.length !== 2) return null;
  const [corpo, assinatura] = partes;
  try {
    const valida = await crypto.subtle.verify(
      "HMAC",
      await chave(segredo),
      b64UrlParaBytes(assinatura),
      new TextEncoder().encode(corpo),
    );
    if (!valida) return null;
    const json = new TextDecoder().decode(b64UrlParaBytes(corpo));
    const payload = JSON.parse(json) as PayloadSessao;
    if (!payload || typeof payload.uid !== "string" || typeof payload.exp !== "number") return null;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
