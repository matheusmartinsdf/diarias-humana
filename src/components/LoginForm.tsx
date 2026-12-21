"use client";

import { useActionState, useRef } from "react";
import { entrar } from "@/actions/auth";
import { ROTULO_PAPEL } from "@/domain/permissions";
import { CONTAS_DEMO, SENHA_DEMO } from "@/lib/contas-demo";

export function LoginForm() {
  const [estado, acao, pendente] = useActionState(entrar, {});
  const formRef = useRef<HTMLFormElement>(null);

  function entrarComo(email: string) {
    const form = formRef.current;
    if (!form) return;
    const emailInput = form.elements.namedItem("email");
    const senhaInput = form.elements.namedItem("senha");
    if (emailInput instanceof HTMLInputElement) emailInput.value = email;
    if (senhaInput instanceof HTMLInputElement) senhaInput.value = SENHA_DEMO;
    form.requestSubmit();
  }

  return (
    <form ref={formRef} action={acao} className="card p-5 sm:p-7">
      <h1 className="font-display text-3xl">Entrar</h1>
      <p className="mt-1 text-sm text-muted">Uso interno da Humana. Horário de Brasília.</p>
      {estado.erro ? (
        <p role="alert" className="mt-4 rounded-2xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {estado.erro}
        </p>
      ) : null}
      <label className="mt-5 block">
        <span className="rotulo obrigatorio">E-mail</span>
        <input className="campo" name="email" type="email" autoComplete="username" required data-testid="email" />
      </label>
      <label className="mt-4 block">
        <span className="rotulo obrigatorio">Senha</span>
        <input className="campo" name="senha" type="password" autoComplete="current-password" required data-testid="senha" />
      </label>
      <button className="btn btn-primary mt-5 w-full" type="submit" disabled={pendente} data-testid="entrar">
        {pendente ? "Entrando..." : "Entrar"}
      </button>

      <div className="mt-6 border-t border-line pt-4">
        <p className="text-sm font-bold">Contas de demonstração</p>
        <p className="mt-1 text-xs text-muted">
          Senha de todas: <span className="font-semibold text-ink">{SENHA_DEMO}</span>. Dados fictícios, só para este ambiente.
        </p>
        <div className="mt-3 grid gap-2">
          {CONTAS_DEMO.map((conta) => (
            <button
              key={conta.email}
              type="button"
              className="flex items-center justify-between rounded-2xl border border-line px-3 py-2 text-left hover:bg-paper"
              onClick={() => entrarComo(conta.email)}
              data-testid={`demo-${conta.papel.toLowerCase()}-${conta.email.split("@")[0]}`}
            >
              <span>
                <span className="block text-sm font-semibold">{conta.nome}</span>
                <span className="block text-xs text-muted">{conta.descricao}</span>
              </span>
              <span className="text-xs font-bold text-pine">{ROTULO_PAPEL[conta.papel]}</span>
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
