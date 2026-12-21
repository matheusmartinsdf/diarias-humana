import { describe, expect, it } from "vitest";
import { resolverMime, validarAnexo, validarLancamento, type EntradaLancamento } from "./lancamento";

function entrada(parcial: Partial<EntradaLancamento> = {}): EntradaLancamento {
  return {
    dataInicial: "2026-12-10",
    dataFinal: "2026-12-12",
    valorDiaCentavos: 18000,
    ajustarTotal: false,
    totalCentavos: null,
    totalJustificativa: "",
    posto: "Posto Centro",
    motivo: "Cobertura de férias",
    nomeAusente: "Carlos Eduardo Lima",
    funcao: "Técnico de Enfermagem",
    nomeDiarista: "Ana Clara Mendes",
    cpf: "529.982.247-25",
    banco: "Nubank",
    chavePix: "ana.clara.demo@exemplo.com",
    solicitanteId: "sup-1",
    observacao: "",
    overrideJustificativa: "",
    quantidadeExatos: 0,
    podeOverride: false,
    ...parcial,
  };
}

describe("lançamento", () => {
  it("deriva 3 dias e o total de 3 x valor do dia", () => {
    const resultado = validarLancamento(entrada());
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.valor.quantidade).toBe(3);
    expect(resultado.valor.datas).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(resultado.valor.totalCentavos).toBe(54000);
    expect(resultado.valor.totalJustificativa).toBeNull();
  });

  it("só aceita total diferente do cálculo com justificativa", () => {
    const semJustificativa = validarLancamento(
      entrada({ ajustarTotal: true, totalCentavos: 50000, totalJustificativa: "curta" }),
    );
    expect(semJustificativa.ok).toBe(false);
    if (semJustificativa.ok) return;
    expect(semJustificativa.erros.totalJustificativa).toMatch(/justificativa/);

    const comJustificativa = validarLancamento(
      entrada({
        ajustarTotal: true,
        totalCentavos: 50000,
        totalJustificativa: "Desconto combinado com o posto por saída antecipada.",
      }),
    );
    expect(comJustificativa.ok).toBe(true);
    if (!comJustificativa.ok) return;
    expect(comJustificativa.valor.totalCentavos).toBe(50000);
  });

  it("recusa valor zerado, data invertida e CPF inválido", () => {
    const resultado = validarLancamento(
      entrada({ valorDiaCentavos: 0, dataFinal: "2026-12-01", cpf: "111.111.111-11" }),
    );
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.erros.valorDia).toBeTruthy();
    expect(resultado.erros.dataFinal).toBeTruthy();
    expect(resultado.erros.cpf).toMatch(/CPF/);
  });

  it("exige o nome de quem está ausente em cobertura", () => {
    const resultado = validarLancamento(entrada({ nomeAusente: "" }));
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.erros.nomeAusente).toBeTruthy();
  });

  it("bloqueia salvar atestado sem foto e aceita com anexo ou quando já existe um", () => {
    expect(validarAnexo(null, true, 0)).toMatch(/não foi salvo/);
    expect(validarAnexo(null, true, 1)).toBeNull();
    expect(validarAnexo(null, false, 0)).toBeNull();
    expect(validarAnexo({ mime: "image/png", tamanho: 1200 }, true, 0)).toBeNull();
    expect(validarAnexo({ mime: "text/plain", tamanho: 10 }, true, 0)).toMatch(/JPG/);
    expect(validarAnexo({ mime: "application/pdf", tamanho: 9 * 1024 * 1024 }, true, 0)).toMatch(/8 MB/);
  });

  it("reconhece foto pela extensão quando o navegador não manda o tipo", () => {
    expect(resolverMime("", "atestado.JPG")).toBe("image/jpeg");
    expect(resolverMime("application/octet-stream", "documento.pdf")).toBe("application/pdf");
    expect(resolverMime("image/jpg", "foto.jpg")).toBe("image/jpeg");
    expect(resolverMime("text/plain", "nota.txt")).toBeNull();
  });

  it("bloqueia duplicidade exata para quem não pode autorizar", () => {
    const supervisor = validarLancamento(
      entrada({ quantidadeExatos: 1, podeOverride: false, overrideJustificativa: "Quero lançar mesmo assim hoje." }),
    );
    expect(supervisor.ok).toBe(false);
    if (supervisor.ok) return;
    expect(supervisor.erros.duplicidade).toMatch(/bloqueado/);
  });

  it("permite a exceção do DP somente com justificativa registrada", () => {
    const semTexto = validarLancamento(entrada({ quantidadeExatos: 2, podeOverride: true, overrideJustificativa: "ok" }));
    expect(semTexto.ok).toBe(false);
    if (semTexto.ok) return;
    expect(semTexto.erros.overrideJustificativa).toMatch(/auditoria/);

    const autorizado = validarLancamento(
      entrada({
        quantidadeExatos: 2,
        podeOverride: true,
        overrideJustificativa: "Cobertura complementar autorizada pela coordenação do posto.",
      }),
    );
    expect(autorizado.ok).toBe(true);
    if (!autorizado.ok) return;
    expect(autorizado.valor.overrideJustificativa).toMatch(/coordenação/);
  });

  it("exige anexo para falta por atestado e para um motivo livre que cite atestado", () => {
    const falta = validarLancamento(entrada({ motivo: "Falta por atestado" }));
    expect(falta.ok).toBe(true);
    if (!falta.ok) return;
    expect(falta.valor.exigeAtestado).toBe(true);
    expect(validarAnexo(null, falta.valor.exigeAtestado, 0)).toBeTruthy();

    const livre = validarLancamento(entrada({ motivo: "Atestado médico", nomeAusente: "Fernanda Dias" }));
    expect(livre.ok).toBe(true);
    if (!livre.ok) return;
    expect(livre.valor.exigeAtestado).toBe(true);

    const ferias = validarLancamento(entrada());
    expect(ferias.ok && ferias.valor.exigeAtestado).toBe(false);
  });
});
