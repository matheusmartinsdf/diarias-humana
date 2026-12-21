# Humana · Sistema de diárias

Sistema interno para lançar, conferir, pagar e auditar diárias (coberturas de posto) da Humana. Os supervisores continuam pedindo no grupo de WhatsApp. A Eliane, do Departamento Pessoal, registra no sistema no lugar da planilha.

A interface, as mensagens e este guia estão em português do Brasil. Valores em real (BRL), datas em DD/MM/AAAA e horário de Brasília (`America/Sao_Paulo`, UTC−3, sem horário de verão).

## O que o sistema faz

1. **Lançamento, feito pela Eliane.** O supervisor pede no WhatsApp. O DP transcreve: data inicial, data final, quantidade calculada pelos dias do período (inclusive), valor do dia, solicitante (quem postou no grupo), posto, motivo, funcionário ausente quando a cobertura exige, função, diarista, CPF com dígitos verificadores, banco, chave Pix e total. O total é quantidade × valor do dia. Só muda com justificativa. O lançamento já nasce a pagar.
2. **Pagamento.** Relatório filtrável para o financeiro (Sr. Alberto), em PDF e Excel, com diarista, CPF, banco, Pix, posto, período e valor. Baixa individual ou em lote, gravando `PGTO DD.MM` e quem marcou.
3. **Painel.** Totais pagos e a pagar, ranking de solicitantes, lançamentos por dia e gasto por posto, motivo e mês.
4. **Atestados.** Motivo de atestado (cobertura de atestado, falta por atestado e qualquer motivo que cite atestado) exige foto ou PDF. O relatório mostra quem tem anexo e a validade: pendente, válido ou inválido, com notas do DP.
5. **Duplicidade.** Bloqueia o mesmo CPF no mesmo posto e data. Alerta a mesma pessoa em outro posto e dois diaristas no mesmo posto e dia. O DP pode autorizar a duplicidade exata com justificativa, que entra na auditoria.
6. **Pessoas.** Cadastro de diaristas e de funcionários ausentes, com histórico, totais e busca.
7. **Papéis e auditoria.** DP, diretoria, financeiro e supervisor. Cada ação sensível fica registrada.

O lançamento de vários dias vira um único registro, com um dia de cobertura para cada data. Duplicidade, gráfico e gasto por dia usam esses dias. O pagamento continua sendo uma linha só, com o total do período.

## Papéis

| Papel | Quem, na demonstração | O que faz |
| --- | --- | --- |
| DP | Eliane Duarte | Única pessoa que lança. Registra o pedido do WhatsApp já como "a pagar", anexa e valida atestado, autoriza duplicidade, pode marcar ou desfazer pagamento |
| CEO | Leandro Leal | Vê painel, listas, pessoas e auditoria. Não lança nem dá baixa |
| Financeiro | Alberto Nogueira | Vê o relatório, exporta PDF/Excel e marca o pagamento |
| Supervisor | Matheus, Fabiano, Erickson, Beatriz, Daniel Noturno, Lucimar | Pede a diária no WhatsApp. No sistema, só consulta o que a Eliane registrou no seu nome |

A permissão é conferida no servidor, em cada ação e em cada exportação.

## Stack

- Next.js (App Router) e React
- Tailwind CSS
- Prisma com SQLite em desenvolvimento
- Vitest para as regras de negócio
- ExcelJS e PDFKit para os relatórios

O desenvolvimento local usa SQLite. Se `DATABASE_URL` começar com `postgres://` ou `postgresql://`, o start gera o cliente, aplica as migrações de `prisma/postgres` e sobe o sistema nesse banco. O modelo usa textos, inteiros (centavos) e datas `AAAA-MM-DD`.

## Pré-requisitos

- Node.js 22 ou superior
- npm

## Instalar e rodar

Na raiz do projeto:

```bash
npm install
cp .env.example .env
npm run db:deploy
npm run db:seed -- --env-file=.env
npm test
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

Para a Vercel com Neon Postgres, conecte o repositório e defina `DATABASE_URL` com a URL do Neon. `DIRECT_URL` é opcional: se faltar, o build usa a própria `DATABASE_URL`. `SESSION_SECRET` também é opcional; sem ela, o build grava o segredo na tabela `Config` e o runtime lê de lá. O `npm run build` gera o client do Postgres, aplica `prisma migrate deploy` e cria as contas do grupo só se o banco ainda não tiver usuários. A Vercel não executa `npm start`.

Os anexos ficam em `Anexo.conteudo`. Na Vercel e no Postgres o sistema não grava em `data/uploads`.

Para um servidor Node comum:

```bash
npm install
npm run build
npm start
```

`npm start` aplica as migrações, cria as contas do grupo se o banco estiver vazio e sobe o servidor em `0.0.0.0` na porta `PORT` (padrão 3000).

`npm run db:deploy` aplica as migrações já versionadas. Em desenvolvimento, `npm run db:migrate` (`prisma migrate dev`) cria migrações novas.

No SQLite local, o banco fica em `prisma/dev.db`. Fotos e PDFs de atestado também ficam gravados no banco, para continuarem disponíveis se o disco do ambiente publicado for recriado. Uma cópia em `data/uploads/` é mantida quando o disco permite. Esses arquivos entram no `.gitignore`.

`npm run db:seed` recria usuários, pessoas e diárias de demonstração. Aceita `--env-file=.env`. Rode de novo quando quiser voltar ao estado inicial. A senha de demonstração é a mesma para todas as contas.

### Contas de demonstração

Senha: `Humana@2026`

| Nome | E-mail | Papel |
| --- | --- | --- |
| Eliane Duarte | eliane@humana.demo | DP |
| Leandro Leal | leandro@humana.demo | CEO |
| Alberto Nogueira | alberto@humana.demo | Financeiro |
| Matheus Ribeiro | matheus@humana.demo | Supervisor |
| Fabiano Costa | fabiano@humana.demo | Supervisor |
| Erickson Lima | erickson@humana.demo | Supervisor |
| Beatriz Alves | beatriz@humana.demo | Supervisor |
| Daniel Noturno | daniel.noturno@humana.demo | Supervisor |
| Lucimar Souza | lucimar@humana.demo | Supervisor |

CPFs da demonstração têm dígito verificador válido e são fictícios: `100.000.001-08`, `100.000.002-80`, `100.000.003-61`, `100.000.004-42`, `100.000.005-23`, `100.000.006-04`, `100.000.007-95`, `100.000.008-76`.

A base já traz:

- diárias pagas e a pagar neste mês e no mês anterior
- pedidos de supervisor já lançados pela Eliane, inclusive um atestado ainda pendente de conferência da imagem
- atestado com PDF marcado como válido
- atestado com foto ainda pendente de revisão
- um caso legado de atestado sem anexo, para o relatório de verificação
- uma duplicidade exata autorizada (Camila Rocha, UBS Jardim das Flores)
- a mesma diarista em dois postos no mesmo dia
- dois diaristas no mesmo posto e dia

## Testes

```bash
npm test
npm run lint
```

Os testes cobrem CPF, período e quantidade de dias, total em centavos, rateio por dia, obrigatoriedade da foto de atestado, os três tipos de duplicidade, a exceção com justificativa e a matriz de permissões. Não sobem o servidor. `npm run lint` confere as regras do Next e do React.

## Variáveis

| Variável | Função |
| --- | --- |
| `DATABASE_URL` | SQLite (`file:./dev.db`, relativo à pasta `prisma/`) ou Postgres (`postgresql://...`). Sem valor, o start usa `data/humana.db`. |
| `DIRECT_URL` | Conexão direta do Postgres para as migrações. Se faltar, usa `DATABASE_URL`. |
| `SESSION_SECRET` | Segredo do cookie de sessão. Mínimo de 16 caracteres. Se faltar, o runtime lê o valor gravado em `Config`. |
| `UPLOAD_DIR` | Cópia local opcional dos atestados, só no SQLite com disco gravável. O conteúdo oficial fica no banco. |
| `PORT` | Porta do `npm start`. Padrão: `3000`. |

## Fluxo

```text
Supervisor pede no WhatsApp → Eliane lança (a pagar) → Financeiro marca PGTO → Paga
```

Cancelada e recusada saem da detecção de duplicidade. Diária paga continua contando, para o mesmo dia não ser pago duas vezes. O DP pode desfazer uma baixa indevida; o estorno também vai para a auditoria.

## Pastas

```text
prisma/            schema, migrações e seed
src/domain/        regras puras (CPF, datas, dinheiro, duplicidade, permissão, validação)
src/server/        gravação, consultas, PDF e Excel
src/actions/       mutações autenticadas
src/app/           telas e rotas de exportação e anexo
src/components/    interface
data/uploads/      arquivos de atestado (gerados no seed e nos lançamentos)
```

## Fora deste momento

- Envio pelo WhatsApp
- Login corporativo (SSO)
- E-mail automático do relatório para o financeiro
- Login corporativo além das contas do grupo

As contas iniciais usam a senha `Humana@2026`. Troque essa senha antes de abrir o sistema para além do grupo.
