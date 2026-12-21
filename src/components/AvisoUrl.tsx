"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function Mensagem() {
  const params = useSearchParams();
  const aviso = params.get("aviso");
  const erro = params.get("erro");
  if (!aviso && !erro) return null;
  return (
    <div
      role="status"
      className={`mb-4 rounded-2xl px-4 py-3 text-sm ${erro ? "bg-danger-soft text-danger" : "bg-moss text-pine"}`}
    >
      {erro || aviso}
    </div>
  );
}

export function AvisoUrl() {
  return (
    <Suspense>
      <Mensagem />
    </Suspense>
  );
}
