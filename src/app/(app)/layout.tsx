import { AppShell } from "@/components/AppShell";
import { itensNavegacao } from "@/domain/permissions";
import { exigirUsuario } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  return (
    <AppShell usuario={usuario} itens={itensNavegacao(usuario.papel)}>
      {children}
    </AppShell>
  );
}
