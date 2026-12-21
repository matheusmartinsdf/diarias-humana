export function apenasDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

export function formatarCpf(valor: string): string {
  const digitos = apenasDigitos(valor);
  if (digitos.length !== 11) return valor.trim();
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
}

export function cpfValido(valor: string): boolean {
  const cpf = apenasDigitos(valor);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  const numeros = cpf.split("").map(Number);
  let soma = 0;
  for (let indice = 0; indice < 9; indice += 1) soma += numeros[indice] * (10 - indice);
  let resto = soma % 11;
  const primeiro = resto < 2 ? 0 : 11 - resto;
  if (numeros[9] !== primeiro) return false;

  soma = 0;
  for (let indice = 0; indice < 10; indice += 1) soma += numeros[indice] * (11 - indice);
  resto = soma % 11;
  const segundo = resto < 2 ? 0 : 11 - resto;
  return numeros[10] === segundo;
}
