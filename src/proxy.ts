import { NextResponse, type NextRequest } from "next/server";
import { segredoSessao } from "@/lib/env";
import { COOKIE_SESSAO, lerSessao } from "@/lib/session-token";

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(COOKIE_SESSAO)?.value;
  const sessao = await lerSessao(token, await segredoSessao());
  const caminho = request.nextUrl.pathname;
  if (caminho === "/api/saude") return NextResponse.next();
  const ehLogin = caminho === "/login";

  if (sessao && (ehLogin || caminho === "/")) {
    return NextResponse.redirect(new URL("/painel", request.url));
  }

  if (!sessao && !ehLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
