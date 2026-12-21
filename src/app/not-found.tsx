import Link from "next/link";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
      <p className="text-sm font-semibold text-terra">Humana</p>
      <h1 className="mt-2 font-display text-4xl">Página não encontrada</h1>
      <Link className="btn btn-primary mt-6 w-fit" href="/painel">
        Voltar ao painel
      </Link>
    </main>
  );
}
