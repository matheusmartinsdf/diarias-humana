import type { Conflito } from "./duplicates";

export type EstadoFormulario = {
  erros: Record<string, string>;
  conflitos: Conflito[];
};

export const estadoInicial: EstadoFormulario = { erros: {}, conflitos: [] };
