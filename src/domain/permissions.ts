export const PAPEIS = ["DP", "CEO", "FINANCEIRO", "SUPERVISOR"] as const;
export type Papel = (typeof PAPEIS)[number];

export const ROTULO_PAPEL: Record<Papel, string> = {
  DP: "Departamento Pessoal",
  CEO: "Diretoria",
  FINANCEIRO: "Financeiro",
  SUPERVISOR: "Supervisor",
};

export type Acao =
  | "diaria.criar"
  | "diaria.ver.todas"
  | "diaria.aprovar"
  | "diaria.recusar"
  | "diaria.cancelar"
  | "diaria.pagar"
  | "diaria.estornar"
  | "diaria.override"
  | "atestado.revisar"
  | "relatorio.pagamento"
  | "relatorio.exportar"
  | "painel.executivo"
  | "auditoria.ver"
  | "pessoa.ver.completa";

const MATRIZ: Record<Acao, Papel[]> = {
  "diaria.criar": ["DP"],
  "diaria.ver.todas": ["DP", "CEO", "FINANCEIRO"],
  "diaria.aprovar": ["DP"],
  "diaria.recusar": ["DP"],
  "diaria.cancelar": ["DP"],
  "diaria.pagar": ["DP", "FINANCEIRO"],
  "diaria.estornar": ["DP"],
  "diaria.override": ["DP"],
  "atestado.revisar": ["DP"],
  "relatorio.pagamento": ["DP", "CEO", "FINANCEIRO"],
  "relatorio.exportar": ["DP", "CEO", "FINANCEIRO"],
  "painel.executivo": ["CEO", "DP"],
  "auditoria.ver": ["CEO", "DP"],
  "pessoa.ver.completa": ["DP", "CEO", "FINANCEIRO"],
};

export function ehPapel(valor: string): valor is Papel {
  return (PAPEIS as readonly string[]).includes(valor);
}

export function pode(papel: Papel, acao: Acao): boolean {
  return MATRIZ[acao].includes(papel);
}

export function statusInicial(papel: Papel): "A_PAGAR" {
  return PAPEIS.includes(papel) ? "A_PAGAR" : "A_PAGAR";
}

export function solicitanteEfetivo(papel: Papel, usuarioId: string, informado: string): string {
  if (papel === "SUPERVISOR") return usuarioId;
  return informado;
}

export function podeVerDiaria(
  papel: Papel,
  usuarioId: string,
  diaria: { solicitanteId: string; criadoPorId: string },
): boolean {
  if (pode(papel, "diaria.ver.todas")) return true;
  return diaria.solicitanteId === usuarioId || diaria.criadoPorId === usuarioId;
}

export function podeEditarDiaria(
  papel: Papel,
  usuarioId: string,
  diaria: { status: string; solicitanteId: string; criadoPorId: string },
): boolean {
  if (!usuarioId) return false;
  if (diaria.status === "PAGA" || diaria.status === "CANCELADA" || diaria.status === "RECUSADA") return false;
  return papel === "DP";
}

export function podeMarcarPaga(papel: Papel, status: string): boolean {
  return pode(papel, "diaria.pagar") && status === "A_PAGAR";
}

export function podeEstornar(papel: Papel, status: string): boolean {
  return pode(papel, "diaria.estornar") && status === "PAGA";
}

export function podeAnexar(papel: Papel, status: string, propria: boolean): boolean {
  if (propria && papel !== "DP") return false;
  if (!propria && papel !== "DP") return false;
  if (status === "CANCELADA" || status === "RECUSADA") return false;
  return papel === "DP";
}

export type ItemNav = { href: string; label: string; teste: string };

export function itensNavegacao(papel: Papel): ItemNav[] {
  const itens: ItemNav[] = [{ href: "/painel", label: "Painel", teste: "nav-painel" }];
  itens.push({
    href: "/diarias",
    label: papel === "SUPERVISOR" ? "Minhas solicitações" : "Diárias",
    teste: "nav-diarias",
  });
  if (pode(papel, "diaria.criar")) {
    itens.push({ href: "/diarias/nova", label: "Novo lançamento", teste: "nav-nova" });
  }
  if (pode(papel, "relatorio.pagamento")) {
    itens.push({ href: "/pagamentos", label: "Pagamentos", teste: "nav-pagamentos" });
  }
  itens.push({ href: "/atestados", label: "Atestados", teste: "nav-atestados" });
  itens.push({ href: "/duplicidades", label: "Duplicidades", teste: "nav-duplicidades" });
  itens.push({ href: "/pessoas", label: "Pessoas", teste: "nav-pessoas" });
  if (pode(papel, "auditoria.ver")) {
    itens.push({ href: "/auditoria", label: "Auditoria", teste: "nav-auditoria" });
  }
  return itens;
}
