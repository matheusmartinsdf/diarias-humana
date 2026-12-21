import { describe, expect, it } from "vitest";
import { cpfValido, formatarCpf } from "./cpf";

describe("CPF", () => {
  it("aceita CPFs de teste com dígitos verificadores corretos", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(cpfValido("11144477735")).toBe(true);
    expect(cpfValido("100.000.001-08")).toBe(true);
  });

  it("rejeita sequência repetida, dígito errado e tamanho inválido", () => {
    expect(cpfValido("111.111.111-11")).toBe(false);
    expect(cpfValido("00000000000")).toBe(false);
    expect(cpfValido("529.982.247-26")).toBe(false);
    expect(cpfValido("123456789")).toBe(false);
    expect(cpfValido("")).toBe(false);
  });

  it("formata 11 dígitos", () => {
    expect(formatarCpf("10000000108")).toBe("100.000.001-08");
  });
});
