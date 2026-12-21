import { formatarBRLTexto } from "@/domain/money";

export function BarList({
  itens,
  vazio,
  modo = "dinheiro",
}: {
  itens: { label: string; value: number; hint?: string }[];
  vazio: string;
  modo?: "dinheiro" | "quantidade";
}) {
  if (itens.length === 0) return <p className="text-sm text-muted">{vazio}</p>;
  const maximo = Math.max(...itens.map((item) => item.value), 1);
  return (
    <ul className="space-y-3">
      {itens.map((item) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{item.label}</span>
            <span className="shrink-0 tabular-nums text-muted">
              {modo === "dinheiro" ? formatarBRLTexto(item.value) : item.value}
              {item.hint ? ` · ${item.hint}` : ""}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper-2">
            <div className="h-2 rounded-full bg-pine" style={{ width: `${Math.max(4, (item.value / maximo) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
