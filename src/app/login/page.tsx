import { LoginForm } from "@/components/LoginForm";

export const metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-8 px-4 py-8 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
      <section>
        <p className="text-sm font-bold tracking-wide text-terra">Departamento Pessoal</p>
        <h1 className="mt-3 max-w-xl font-display text-5xl leading-tight sm:text-6xl">O pedido fica no WhatsApp. O registro fica com a Eliane.</h1>
        <p className="mt-4 max-w-lg text-lg text-muted">
          Os supervisores continuam pedindo a diária no grupo. O Departamento Pessoal lança no sistema, no lugar da planilha. Alberto paga e Leandro acompanha o gasto.
        </p>
        <dl className="mt-8 grid max-w-lg grid-cols-3 gap-3">
          {[
            ["Lançamento", "Período, valor e Pix"],
            ["Atestado", "Foto obrigatória"],
            ["Duplicidade", "Bloqueio com exceção"],
          ].map(([titulo, texto]) => (
            <div key={titulo} className="card p-3">
              <dt className="font-display text-lg leading-tight">{titulo}</dt>
              <dd className="mt-1 text-xs text-muted">{texto}</dd>
            </div>
          ))}
        </dl>
      </section>
      <LoginForm />
    </main>
  );
}
