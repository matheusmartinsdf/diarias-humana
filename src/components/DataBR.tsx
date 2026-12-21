"use client";

import { useState } from "react";
import { dataIsoValida, formatarDataBR, interpretarData } from "@/domain/dates";

function mascara(bruto: string): { texto: string; iso: string } {
  const cru = bruto.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cru) && dataIsoValida(cru)) {
    return { texto: formatarDataBR(cru), iso: cru };
  }
  const digitos = bruto.replace(/\D/g, "").slice(0, 8);
  let texto = digitos;
  if (digitos.length > 4) texto = `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
  else if (digitos.length > 2) texto = `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  const iso = digitos.length === 8 ? (interpretarData(texto) ?? "") : "";
  return { texto, iso };
}

export function DataBR({
  name,
  iso = "",
  onIso,
  obrigatorio,
  teste,
  aria,
  className,
}: {
  name: string;
  iso?: string;
  onIso?: (iso: string) => void;
  obrigatorio?: boolean;
  teste?: string;
  aria?: string;
  className?: string;
}) {
  const exibicao = dataIsoValida(iso) ? formatarDataBR(iso) : "";
  const [rascunho, setRascunho] = useState<string | null>(null);
  const texto = rascunho ?? exibicao;

  return (
    <input
      id={name}
      className={className ?? "campo"}
      name={name}
      inputMode="numeric"
      autoComplete="off"
      placeholder="DD/MM/AAAA"
      required={obrigatorio}
      aria-label={aria}
      data-testid={teste}
      value={texto}
      onChange={(evento) => {
        const aplicado = mascara(evento.target.value);
        setRascunho(aplicado.texto);
        onIso?.(aplicado.iso);
      }}
    />
  );
}
