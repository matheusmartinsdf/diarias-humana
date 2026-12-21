import type { Papel } from "@/domain/permissions";

export const SENHA_DEMO = "Humana@2026";

export const CONTAS_DEMO: { nome: string; papel: Papel; email: string; descricao: string }[] = [
  {
    nome: "Eliane Duarte",
    papel: "DP",
    email: "eliane@humana.demo",
    descricao: "Registra o que chegou no WhatsApp, no lugar da planilha",
  },
  {
    nome: "Leandro Leal",
    papel: "CEO",
    email: "leandro@humana.demo",
    descricao: "Painel, gastos e auditoria",
  },
  {
    nome: "Alberto Nogueira",
    papel: "FINANCEIRO",
    email: "alberto@humana.demo",
    descricao: "Relatório para pagamento e baixa",
  },
  {
    nome: "Matheus Ribeiro",
    papel: "SUPERVISOR",
    email: "matheus@humana.demo",
    descricao: "Pede no WhatsApp e consulta o que está no seu nome",
  },
  { nome: "Fabiano Costa", papel: "SUPERVISOR", email: "fabiano@humana.demo", descricao: "Supervisor" },
  { nome: "Erickson Lima", papel: "SUPERVISOR", email: "erickson@humana.demo", descricao: "Supervisor" },
  { nome: "Beatriz Alves", papel: "SUPERVISOR", email: "beatriz@humana.demo", descricao: "Supervisora" },
  {
    nome: "Daniel Noturno",
    papel: "SUPERVISOR",
    email: "daniel.noturno@humana.demo",
    descricao: "Supervisor noturno",
  },
  { nome: "Lucimar Souza", papel: "SUPERVISOR", email: "lucimar@humana.demo", descricao: "Supervisora" },
];
