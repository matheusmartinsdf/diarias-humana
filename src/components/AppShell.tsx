"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { sair } from "@/actions/auth";
import { ROTULO_PAPEL, type ItemNav, type Papel } from "@/domain/permissions";
import { AvisoUrl } from "./AvisoUrl";

export function AppShell({
  usuario,
  itens,
  children,
}: {
  usuario: { nome: string; email: string; papel: Papel };
  itens: ItemNav[];
  children: React.ReactNode;
}) {
  const caminho = usePathname();
  const [menuDoCaminho, setMenuDoCaminho] = useState<string | null>(null);
  const aberto = menuDoCaminho === caminho;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-line bg-card/80 px-4 py-6 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto">
        <Marca />
        <Navegacao caminho={caminho} itens={itens} />
        <Usuario usuario={usuario} />
      </aside>

      {aberto ? (
        <>
          <button className="fixed inset-0 z-30 bg-ink/40 lg:hidden" type="button" aria-label="Fechar menu" onClick={() => setMenuDoCaminho(null)} />
          <aside className="fixed inset-y-0 left-0 z-40 flex w-[min(86vw,320px)] flex-col border-r border-line bg-card px-4 py-6 lg:hidden">
            <Marca />
            <Navegacao caminho={caminho} itens={itens} />
            <Usuario usuario={usuario} />
          </aside>
        </>
      ) : null}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur lg:hidden">
          <button className="btn btn-ghost px-3" type="button" data-testid="abrir-menu" onClick={() => setMenuDoCaminho(caminho)}>
            Menu
          </button>
          <p className="font-display text-xl">Humana</p>
          <span className="w-16" />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-5 lg:px-8 lg:py-8">
          <AvisoUrl />
          {children}
        </main>
      </div>
    </div>
  );
}

function Navegacao({ caminho, itens }: { caminho: string; itens: ItemNav[] }) {
  return (
    <nav className="mt-8 flex flex-col gap-1">
      {itens.map((item) => {
        const ativo = itemAtivo(caminho, item, itens);
        return (
          <Link
            key={item.href}
            href={item.href}
            data-testid={item.teste}
            className={`rounded-2xl px-3 py-2.5 text-sm font-semibold ${ativo ? "bg-pine text-white" : "text-ink hover:bg-moss"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function itemAtivo(caminho: string, item: ItemNav, itens: ItemNav[]) {
  if (caminho === item.href) return true;
  if (item.href === "/painel" || !caminho.startsWith(`${item.href}/`)) return false;
  return !itens.some(
    (outro) =>
      outro.href !== item.href &&
      outro.href.startsWith(`${item.href}/`) &&
      (caminho === outro.href || caminho.startsWith(`${outro.href}/`)),
  );
}

function Marca() {
  return (
    <div className="flex items-center gap-3 px-1">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-pine font-display text-xl text-white">H</span>
      <div>
        <p className="font-display text-2xl leading-none">Humana</p>
        <p className="text-xs font-semibold tracking-wide text-muted">Diárias</p>
      </div>
    </div>
  );
}

function Usuario({ usuario }: { usuario: { nome: string; email: string; papel: Papel } }) {
  return (
    <div className="mt-auto rounded-2xl bg-paper px-3 py-3">
      <p className="text-sm font-bold">{usuario.nome}</p>
      <p className="text-xs text-muted">{ROTULO_PAPEL[usuario.papel]}</p>
      <form action={sair} className="mt-3">
        <button className="btn btn-ghost w-full" type="submit">
          Sair
        </button>
      </form>
    </div>
  );
}
