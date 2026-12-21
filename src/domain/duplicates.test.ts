import { describe, expect, it } from "vitest";
import { detectarDuplicidades, listarParesDuplicados, type Cobertura } from "./duplicates";

const base: Cobertura = {
  diariaId: "d1",
  cpf: "529.982.247-25",
  posto: "Posto Centro",
  pessoaNome: "Ana Clara",
  datas: ["2026-12-10", "2026-12-11"],
  status: "A_PAGAR",
};

describe("duplicidades", () => {
  it("bloqueia o mesmo CPF, a mesma data e o mesmo posto", () => {
    const resultado = detectarDuplicidades(
      { cpf: "52998224725", posto: "posto  centro", datas: ["2026-12-11", "2026-12-12"] },
      [base],
    );
    expect(resultado.exatos.map((item) => item.data)).toEqual(["2026-12-11"]);
    expect(resultado.alertas).toHaveLength(0);
    expect(resultado.exatos[0]?.mensagem).toMatch(/Duplicidade exata/);
    expect(resultado.exatos[0]?.mensagem).toMatch(/Lançamento de 10\/12\/2026 a 11\/12\/2026/);
  });

  it("alerta a mesma pessoa em outro posto, sem tratar como duplicidade exata", () => {
    const resultado = detectarDuplicidades(
      { cpf: "52998224725", posto: "Posto Norte", datas: ["2026-12-10"] },
      [base],
    );
    expect(resultado.exatos).toHaveLength(0);
    expect(resultado.alertas.map((item) => item.tipo)).toEqual(["MESMA_PESSOA_OUTRO_POSTO"]);
  });

  it("alerta outro diarista no mesmo posto e data", () => {
    const resultado = detectarDuplicidades(
      { cpf: "11144477735", posto: "Posto Centro", datas: ["2026-12-10"] },
      [base],
    );
    expect(resultado.exatos).toHaveLength(0);
    expect(resultado.alertas[0]?.tipo).toBe("MESMO_POSTO_OUTRA_PESSOA");
    expect(resultado.alertas[0]?.pessoaNome).toBe("Ana Clara");
  });

  it("ignora canceladas, recusadas, o próprio lançamento e dias sem interseção", () => {
    const existentes: Cobertura[] = [
      { ...base, status: "CANCELADA" },
      { ...base, diariaId: "d2", status: "RECUSADA" },
      { ...base, diariaId: "d3", datas: ["2026-12-20"] },
    ];
    const resultado = detectarDuplicidades(
      { diariaId: "d1", cpf: base.cpf, posto: base.posto, datas: ["2026-12-10"] },
      [{ ...base }, ...existentes],
    );
    expect(resultado.exatos).toHaveLength(0);
    expect(resultado.alertas).toHaveLength(0);
  });

  it("lista cada par uma vez e separa os três tipos", () => {
    const itens: Cobertura[] = [
      base,
      { ...base, diariaId: "exata", override: true },
      {
        diariaId: "norte",
        cpf: base.cpf,
        posto: "Posto Norte",
        pessoaNome: "Ana Clara",
        datas: ["2026-12-10"],
        status: "A_PAGAR",
      },
      {
        diariaId: "joao",
        cpf: "11144477735",
        posto: "Posto Centro",
        pessoaNome: "João",
        datas: ["2026-12-11"],
        status: "PAGA",
      },
      {
        diariaId: "livre",
        cpf: "10000000108",
        posto: "Posto Sul",
        pessoaNome: "Helena",
        datas: ["2026-12-01"],
        status: "A_PAGAR",
      },
    ];
    const pares = listarParesDuplicados(itens);
    expect(pares.filter((par) => par.tipo === "EXATO")).toHaveLength(1);
    expect(pares.find((par) => par.tipo === "EXATO")?.override).toBe(true);
    expect(pares.some((par) => par.tipo === "MESMA_PESSOA_OUTRO_POSTO")).toBe(true);
    expect(pares.some((par) => par.tipo === "MESMO_POSTO_OUTRA_PESSOA")).toBe(true);
    expect(pares.some((par) => par.diariaA === "livre" || par.diariaB === "livre")).toBe(false);
  });
});
