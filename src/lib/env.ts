export function segredoSessao(): string {
  const valor = process.env.SESSION_SECRET;
  if (valor && valor.length >= 16) return valor;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Defina SESSION_SECRET com pelo menos 16 caracteres.");
  }
  return "dev-only-humana-diarias-session-secret-2026";
}
