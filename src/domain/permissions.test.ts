import { describe, expect, it } from "vitest";
import {
  itensNavegacao,
  pode,
  podeAnexar,
  podeEditarDiaria,
  podeEstornar,
  podeMarcarPaga,
  podeVerDiaria,
  solicitanteEfetivo,
  statusInicial,
  type Papel,
} from "./permissions";

const papeis: Papel[] = ["DP", "CEO", "FINANCEIRO", "SUPERVISOR"];

describe("permissões", () => {
  it("faz o lançamento da Eliane nascer a pagar", () => {
    expect(statusInicial("DP")).toBe("A_PAGAR");
    expect(statusInicial("SUPERVISOR")).toBe("A_PAGAR");
    expect(statusInicial("CEO")).toBe("A_PAGAR");
  });

  it("prende o supervisor ao próprio usuário como solicitante", () => {
    expect(solicitanteEfetivo("SUPERVISOR", "matheus", "fabiano")).toBe("matheus");
    expect(solicitanteEfetivo("DP", "eliane", "fabiano")).toBe("fabiano");
  });

  it("restringe pagamento, exceção, auditoria e visão completa", () => {
    for (const papel of papeis) {
      expect(pode(papel, "diaria.pagar")).toBe(papel === "DP" || papel === "FINANCEIRO");
      expect(pode(papel, "diaria.override")).toBe(papel === "DP");
      expect(pode(papel, "auditoria.ver")).toBe(papel === "DP" || papel === "CEO");
      expect(pode(papel, "pessoa.ver.completa")).toBe(papel !== "SUPERVISOR");
      expect(pode(papel, "diaria.criar")).toBe(papel === "DP");
      expect(pode(papel, "relatorio.pagamento")).toBe(papel !== "SUPERVISOR");
      expect(pode(papel, "painel.executivo")).toBe(papel === "CEO" || papel === "DP");
      expect(pode(papel, "atestado.revisar")).toBe(papel === "DP");
    }
  });

  it("deixa o supervisor consultar o que está no nome dele, e só o DP altera", () => {
    const propria = { solicitanteId: "matheus", criadoPorId: "eliane", status: "A_PAGAR" };
    const alheia = { solicitanteId: "fabiano", criadoPorId: "eliane", status: "A_PAGAR" };
    expect(podeVerDiaria("SUPERVISOR", "matheus", propria)).toBe(true);
    expect(podeVerDiaria("SUPERVISOR", "matheus", alheia)).toBe(false);
    expect(podeVerDiaria("FINANCEIRO", "alberto", alheia)).toBe(true);
    expect(podeEditarDiaria("SUPERVISOR", "matheus", propria)).toBe(false);
    expect(podeEditarDiaria("SUPERVISOR", "matheus", { ...propria, status: "PENDENTE_REVISAO" })).toBe(false);
    expect(podeEditarDiaria("DP", "eliane", alheia)).toBe(true);
    expect(podeEditarDiaria("DP", "eliane", { ...alheia, status: "PAGA" })).toBe(false);
    expect(podeEditarDiaria("FINANCEIRO", "alberto", alheia)).toBe(false);
    expect(podeEditarDiaria("CEO", "leandro", alheia)).toBe(false);
  });

  it("só marca paga uma diária a pagar, e só o DP estorna", () => {
    expect(podeMarcarPaga("FINANCEIRO", "A_PAGAR")).toBe(true);
    expect(podeMarcarPaga("FINANCEIRO", "PENDENTE_REVISAO")).toBe(false);
    expect(podeMarcarPaga("CEO", "A_PAGAR")).toBe(false);
    expect(podeMarcarPaga("SUPERVISOR", "A_PAGAR")).toBe(false);
    expect(podeEstornar("DP", "PAGA")).toBe(true);
    expect(podeEstornar("FINANCEIRO", "PAGA")).toBe(false);
  });

  it("controla quem anexa atestado", () => {
    expect(podeAnexar("DP", "A_PAGAR", false)).toBe(true);
    expect(podeAnexar("DP", "PAGA", false)).toBe(true);
    expect(podeAnexar("DP", "CANCELADA", false)).toBe(false);
    expect(podeAnexar("SUPERVISOR", "A_PAGAR", true)).toBe(false);
    expect(podeAnexar("SUPERVISOR", "PENDENTE_REVISAO", true)).toBe(false);
    expect(podeAnexar("CEO", "A_PAGAR", false)).toBe(false);
  });

  it("esconde pagamento e auditoria do menu do supervisor", () => {
    const supervisor = itensNavegacao("SUPERVISOR").map((item) => item.href);
    expect(supervisor).not.toContain("/pagamentos");
    expect(supervisor).not.toContain("/auditoria");
    expect(supervisor).not.toContain("/diarias/nova");
    expect(itensNavegacao("DP").map((item) => item.href)).toContain("/diarias/nova");
    expect(itensNavegacao("CEO").map((item) => item.href)).toContain("/auditoria");
    expect(itensNavegacao("FINANCEIRO").map((item) => item.href)).toContain("/pagamentos");
    expect(itensNavegacao("FINANCEIRO").map((item) => item.href)).not.toContain("/diarias/nova");
  });
});
