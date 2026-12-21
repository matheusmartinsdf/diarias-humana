export function formatarBRL(centavos: number): string {
  const negativo = centavos < 0;
  const absoluto = Math.abs(Math.trunc(centavos));
  const inteiro = Math.floor(absoluto / 100);
  const fracao = String(absoluto % 100).padStart(2, "0");
  const grupos = String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negativo ? "-" : ""}R$ ${grupos},${fracao}`;
}

export function formatarBRLTexto(centavos: number): string {
  return formatarBRL(centavos);
}

export function parseReais(valor: string): number | null {
  let texto = valor.trim().replace(/\s/g, "").replace(/^R\$/i, "");
  if (!texto) return null;
  if (texto.includes(",")) {
    texto = texto.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(texto)) {
    texto = texto.replace(/\./g, "");
  } else if ((texto.match(/\./g) ?? []).length > 1) {
    return null;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(texto)) return null;
  const [inteiro, fracao = ""] = texto.split(".");
  const centavos = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  if (!Number.isSafeInteger(centavos) || centavos <= 0) return null;
  return centavos;
}

export function calcularTotal(quantidade: number, valorDiaCentavos: number): number {
  if (!Number.isInteger(quantidade) || quantidade < 1) {
    throw new Error("Quantidade inválida");
  }
  if (!Number.isInteger(valorDiaCentavos) || valorDiaCentavos < 1) {
    throw new Error("Valor do dia inválido");
  }
  const total = quantidade * valorDiaCentavos;
  if (!Number.isSafeInteger(total)) throw new Error("Total excedeu o limite");
  return total;
}

export function ratearCentavos(total: number, partes: number): number[] {
  if (!Number.isInteger(total) || total < 0) throw new Error("Total inválido");
  if (!Number.isInteger(partes) || partes < 1) throw new Error("Partes inválidas");
  const base = Math.floor(total / partes);
  const resto = total - base * partes;
  return Array.from({ length: partes }, (_, indice) => base + (indice === partes - 1 ? resto : 0));
}
