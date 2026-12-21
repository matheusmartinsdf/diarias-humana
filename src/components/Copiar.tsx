"use client";

import { useState } from "react";

export function Copiar({ valor, rotulo }: { valor: string; rotulo: string }) {
  const [feito, setFeito] = useState(false);
  return (
    <button
      className="btn btn-ghost"
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(valor);
        setFeito(true);
        setTimeout(() => setFeito(false), 1600);
      }}
    >
      {feito ? "Copiado" : rotulo}
    </button>
  );
}
