import { describe, expect, it } from "vitest";
import { calcularTotal, formatarBRLTexto, parseReais, ratearCentavos } from "./money";

describe("valores", () => {
  it("calcula o total como quantidade vezes o valor do dia, em centavos", () => {
    expect(calcularTotal(3, 18000)).toBe(54000);
    expect(calcularTotal(1, 1)).toBe(1);
  });

  it("recusa quantidade ou valor inválidos", () => {
    expect(() => calcularTotal(0, 18000)).toThrow(/Quantidade/);
    expect(() => calcularTotal(2, 0)).toThrow(/Valor/);
    expect(() => calcularTotal(1.5, 100)).toThrow(/Quantidade/);
  });

  it("interpreta reais no formato brasileiro", () => {
    expect(parseReais("180")).toBe(18000);
    expect(parseReais("180,50")).toBe(18050);
    expect(parseReais("R$ 1.234,56")).toBe(123456);
    expect(parseReais("180.50")).toBe(18050);
    expect(parseReais("1.800")).toBe(180000);
    expect(parseReais("0")).toBeNull();
    expect(parseReais("-5")).toBeNull();
    expect(parseReais("")).toBeNull();
  });

  it("rateia o total por dia sem perder centavos", () => {
    expect(ratearCentavos(100, 3)).toEqual([33, 33, 34]);
    expect(ratearCentavos(54000, 3).reduce((a, b) => a + b, 0)).toBe(54000);
  });

  it("formata em real", () => {
    expect(formatarBRLTexto(18050)).toMatch(/R\$\s?180,50/);
  });
});
