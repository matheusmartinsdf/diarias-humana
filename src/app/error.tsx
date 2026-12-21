"use client";

export default function Erro({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
      <p className="text-sm font-semibold text-terra">Humana</p>
      <h1 className="mt-2 font-display text-4xl">Algo saiu do esperado</h1>
      <p className="mt-3 text-muted">Recarregue a tela. Se continuar, avise o Departamento Pessoal.</p>
      <button className="btn btn-primary mt-6 w-fit" type="button" onClick={() => reset()}>
        Tentar de novo
      </button>
    </main>
  );
}
