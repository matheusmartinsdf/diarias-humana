import { cookies } from "next/headers";
import { segredoSessao } from "./env";
import { COOKIE_SESSAO, assinarSessao, lerSessao, type PayloadSessao } from "./session-token";

const DURACAO_MS = 7 * 24 * 60 * 60 * 1000;

export async function lerSessaoAtual(): Promise<PayloadSessao | null> {
  const jar = await cookies();
  return lerSessao(jar.get(COOKIE_SESSAO)?.value, await segredoSessao());
}

export async function gravarSessao(usuarioId: string) {
  const token = await assinarSessao({ uid: usuarioId, exp: Date.now() + DURACAO_MS }, await segredoSessao());
  const jar = await cookies();
  jar.set(COOKIE_SESSAO, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACAO_MS / 1000,
  });
}

export async function apagarSessao() {
  const jar = await cookies();
  jar.delete(COOKIE_SESSAO);
}
