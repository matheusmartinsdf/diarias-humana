import { ROTULO_VALIDADE, rotuloStatus, type ValidadeAtestado } from "@/domain/catalog";

const CLASSES: Record<string, string> = {
  PENDENTE_REVISAO: "bg-gold-soft text-gold",
  A_PAGAR: "bg-info-soft text-info",
  PAGA: "bg-moss text-pine",
  RECUSADA: "bg-danger-soft text-danger",
  CANCELADA: "bg-paper-2 text-muted",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${CLASSES[status] ?? "bg-paper-2 text-muted"}`}>
      {rotuloStatus(status)}
    </span>
  );
}

const VALIDADE: Record<string, string> = {
  PENDENTE: "bg-gold-soft text-gold",
  VALIDO: "bg-moss text-pine",
  INVALIDO: "bg-danger-soft text-danger",
  NAO_APLICA: "bg-paper-2 text-muted",
};

export function ValidadeBadge({ validade }: { validade: string }) {
  const rotulo = ROTULO_VALIDADE[validade as ValidadeAtestado] ?? validade;
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${VALIDADE[validade] ?? "bg-paper-2 text-muted"}`}>{rotulo}</span>;
}
