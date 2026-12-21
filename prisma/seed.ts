import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import PDFDocument from "pdfkit";
import { PrismaClient } from "@prisma/client";
import { motivoExigeAtestado } from "../src/domain/catalog";
import { adicionarDias, hojeSaoPaulo, mesAnteriorInicio, rotuloPgto } from "../src/domain/dates";
import { listarParesDuplicados, type Cobertura } from "../src/domain/duplicates";
import { CONTAS_DEMO, SENHA_DEMO } from "../src/lib/contas-demo";
import { desenharAtestadoPng } from "./demo-arquivos";

function carregarEnvDoSeed() {
  const argv = process.argv;
  const junto = argv.find((item) => item.startsWith("--env-file="));
  const indice = argv.indexOf("--env-file");
  const pedido = junto ? junto.slice("--env-file=".length) : indice >= 0 ? argv[indice + 1] : null;
  const arquivo = pedido || ".env";
  const caminho = path.resolve(process.cwd(), arquivo);
  if (!fsSync.existsSync(caminho)) {
    if (pedido) throw new Error(`Arquivo de ambiente não encontrado: ${arquivo}`);
    return;
  }
  for (const linha of fsSync.readFileSync(caminho, "utf8").split(/\r?\n/)) {
    const limpa = linha.trim();
    if (!limpa || limpa.startsWith("#")) continue;
    const corte = limpa.indexOf("=");
    if (corte < 1) continue;
    const chave = limpa.slice(0, corte).trim();
    let valor = limpa.slice(corte + 1).trim();
    if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) {
      valor = valor.slice(1, -1);
    }
    if (process.env[chave] === undefined) process.env[chave] = valor;
  }
}

carregarEnvDoSeed();

const prisma = new PrismaClient();
const uploads = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "data/uploads");

const CPFS = {
  ana: "10000000108",
  joao: "10000000280",
  camila: "10000000361",
  roberto: "10000000442",
  patricia: "10000000523",
  helena: "10000000604",
  marcos: "10000000795",
  sueli: "10000000876",
};

function escreverPdf() {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 56 });
    const pedacos: Buffer[] = [];
    doc.on("data", (pedaco: Buffer) => pedacos.push(pedaco));
    doc.on("end", () => resolve(Buffer.concat(pedacos)));
    doc.on("error", reject);
    doc.fontSize(22).fillColor("#0e4b3c").text("Atestado médico");
    doc.moveDown(0.4);
    doc.fontSize(12).fillColor("#1c2430").text("Documento fictício para demonstração do sistema de diárias da Humana.");
    doc.moveDown();
    doc.text("Paciente: Carlos Eduardo Lima");
    doc.text("Afastamento: 2 dias");
    doc.text("Este arquivo não tem validade clínica e não identifica pessoa real.");
    doc.end();
  });
}

async function copiarSePossivel(nome: string, conteudo: Buffer) {
  try {
    await fs.mkdir(uploads, { recursive: true });
    await fs.writeFile(path.join(uploads, nome), conteudo);
  } catch {
    // A demonstração guarda os bytes no banco mesmo sem disco gravável.
  }
}

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.anexo.deleteMany();
  await prisma.diariaDia.deleteMany();
  await prisma.diaria.deleteMany();
  await prisma.pessoa.deleteMany();
  await prisma.user.deleteMany();

  try {
    await fs.mkdir(uploads, { recursive: true });
    for (const nome of await fs.readdir(uploads)) {
      if (nome === ".gitkeep") continue;
      await fs.rm(path.join(uploads, nome), { force: true });
    }
  } catch {
    // Sem pasta gravável, os anexos seguem só no banco.
  }

  const png = desenharAtestadoPng();
  const pngNome = "atestado-patricia.png";
  const pdfNome = "atestado-roberto.pdf";
  const pdf = await escreverPdf();
  await copiarSePossivel(pngNome, png);
  await copiarSePossivel(pdfNome, pdf);
  const pdfTamanho = pdf.length;

  const senhaHash = await bcrypt.hash(SENHA_DEMO, 10);
  const usuarios = new Map<string, { id: string }>();
  for (const conta of CONTAS_DEMO) {
    const usuario = await prisma.user.create({
      data: { nome: conta.nome, email: conta.email, senhaHash, papel: conta.papel },
    });
    usuarios.set(conta.email, usuario);
  }
  const id = (email: string) => {
    const usuario = usuarios.get(email);
    if (!usuario) throw new Error(`Usuário ausente: ${email}`);
    return usuario.id;
  };

  const pessoas = {
    ana: await prisma.pessoa.create({
      data: { nome: "Ana Clara Mendes", cpf: CPFS.ana, banco: "Nubank", chavePix: "ana.clara.demo@exemplo.com", tipo: "DIARISTA" },
    }),
    joao: await prisma.pessoa.create({
      data: { nome: "João Pedro Almeida", cpf: CPFS.joao, banco: "Banco do Brasil", chavePix: "+5511987000002", tipo: "DIARISTA" },
    }),
    camila: await prisma.pessoa.create({
      data: { nome: "Camila Rocha Dias", cpf: CPFS.camila, banco: "Caixa", chavePix: "camila.rocha.demo@exemplo.com", tipo: "DIARISTA" },
    }),
    roberto: await prisma.pessoa.create({
      data: { nome: "Roberto Nunes", cpf: CPFS.roberto, banco: "Itaú", chavePix: "+5511987000004", tipo: "DIARISTA" },
    }),
    patricia: await prisma.pessoa.create({
      data: { nome: "Patrícia Gomes", cpf: CPFS.patricia, banco: "Bradesco", chavePix: "patricia.gomes.demo@exemplo.com", tipo: "DIARISTA" },
    }),
    helena: await prisma.pessoa.create({
      data: { nome: "Helena Duarte", cpf: CPFS.helena, banco: "Inter", chavePix: "helena.duarte.demo@exemplo.com", tipo: "DIARISTA" },
    }),
    marcos: await prisma.pessoa.create({
      data: { nome: "Marcos Vinícius Pinto", cpf: CPFS.marcos, banco: "Santander", chavePix: "+5511987000007", tipo: "DIARISTA" },
    }),
    sueli: await prisma.pessoa.create({
      data: { nome: "Sueli Aparecida Ramos", cpf: CPFS.sueli, banco: "Banco do Brasil", chavePix: "sueli.ramos.demo@exemplo.com", tipo: "DIARISTA" },
    }),
    carlos: await prisma.pessoa.create({ data: { nome: "Carlos Eduardo Lima", tipo: "FUNCIONARIO" } }),
    fernanda: await prisma.pessoa.create({ data: { nome: "Fernanda Dias", tipo: "FUNCIONARIO" } }),
    paulo: await prisma.pessoa.create({ data: { nome: "Paulo Henrique Melo", tipo: "FUNCIONARIO" } }),
  };

  const hoje = hojeSaoPaulo();
  const dia = (offset: number) => adicionarDias(hoje, offset);
  const inicioMesAnterior = mesAnteriorInicio(hoje);

  async function lancar(entrada: {
    pessoa: { id: string; nome: string };
    solicitante: string;
    criadoPor?: string;
    posto: string;
    motivo: string;
    funcao: string;
    inicio: string;
    fim?: string;
    valorDia: number;
    status: string;
    ausente?: { id: string; nome: string };
    pagamento?: string;
    validade?: string;
    notas?: string;
    observacao?: string;
    override?: string;
    anexo?: { arquivo: string; mime: string; nome: string; tamanho: number; por: string; conteudo: Buffer };
  }) {
    const fim = entrada.fim ?? entrada.inicio;
    const datas: string[] = [];
    for (let cursor = entrada.inicio; cursor <= fim; cursor = adicionarDias(cursor, 1)) datas.push(cursor);
    const criada = await prisma.diaria.create({
      data: {
        dataInicial: entrada.inicio,
        dataFinal: fim,
        quantidade: datas.length,
        valorDiaCentavos: entrada.valorDia,
        totalCentavos: datas.length * entrada.valorDia,
        solicitanteId: id(entrada.solicitante),
        posto: entrada.posto,
        motivo: entrada.motivo,
        exigeAtestado: motivoExigeAtestado(entrada.motivo),
        nomeAusente: entrada.ausente?.nome,
        ausenteId: entrada.ausente?.id,
        funcao: entrada.funcao,
        pessoaId: entrada.pessoa.id,
        status: entrada.status,
        dataPagamento: entrada.pagamento,
        pagoPorId: entrada.pagamento ? id("alberto@humana.demo") : undefined,
        pagoEm: entrada.pagamento ? new Date(`${entrada.pagamento}T15:00:00-03:00`) : undefined,
        atestadoValidade: entrada.validade ?? (motivoExigeAtestado(entrada.motivo) ? "PENDENTE" : "NAO_APLICA"),
        atestadoNotas: entrada.notas,
        observacao: entrada.observacao,
        overrideJustificativa: entrada.override,
        overridePorId: entrada.override ? id("eliane@humana.demo") : undefined,
        overrideEm: entrada.override ? new Date(`${entrada.inicio}T11:00:00-03:00`) : undefined,
        criadoPorId: id(entrada.criadoPor ?? "eliane@humana.demo"),
        createdAt: new Date(`${entrada.inicio}T09:20:00-03:00`),
        dias: { create: datas.map((data) => ({ data })) },
      },
    });
    await prisma.auditLog.create({
      data: {
        actorId: id(entrada.criadoPor ?? "eliane@humana.demo"),
        acao: "CRIAR_DIARIA",
        entidade: "Diaria",
        entidadeId: criada.id,
        detalhes: JSON.stringify({ resumo: `Lançou diária de ${entrada.pessoa.nome} em ${entrada.posto}.` }),
        createdAt: new Date(`${entrada.inicio}T09:21:00-03:00`),
      },
    });
    if (entrada.pagamento) {
      await prisma.auditLog.create({
        data: {
          actorId: id("alberto@humana.demo"),
          acao: "PAGAR_DIARIA",
          entidade: "Diaria",
          entidadeId: criada.id,
          detalhes: JSON.stringify({ resumo: `Registrou ${rotuloPgto(entrada.pagamento)} de ${entrada.pessoa.nome}.`, rotulo: rotuloPgto(entrada.pagamento) }),
          createdAt: new Date(`${entrada.pagamento}T15:05:00-03:00`),
        },
      });
    }
    if (entrada.override) {
      await prisma.auditLog.create({
        data: {
          actorId: id("eliane@humana.demo"),
          acao: "OVERRIDE_DUPLICIDADE",
          entidade: "Diaria",
          entidadeId: criada.id,
          detalhes: JSON.stringify({ resumo: "Autorizou lançamento com duplicidade exata.", justificativa: entrada.override }),
          createdAt: new Date(`${entrada.inicio}T11:01:00-03:00`),
        },
      });
    }
    if (entrada.anexo) {
      await prisma.anexo.create({
        data: {
          diariaId: criada.id,
          arquivo: entrada.anexo.arquivo,
          mimeType: entrada.anexo.mime,
          nomeOriginal: entrada.anexo.nome,
          tamanho: entrada.anexo.tamanho,
          conteudo: new Uint8Array(entrada.anexo.conteudo),
          enviadoPorId: id(entrada.anexo.por),
        },
      });
    }
    if (entrada.validade === "VALIDO") {
      await prisma.auditLog.create({
        data: {
          actorId: id("eliane@humana.demo"),
          acao: "REVISAR_ATESTADO",
          entidade: "Diaria",
          entidadeId: criada.id,
          detalhes: JSON.stringify({ resumo: `Marcou o atestado de ${entrada.pessoa.nome} como válido.` }),
          createdAt: new Date(`${entrada.inicio}T10:00:00-03:00`),
        },
      });
    }
  }

  await lancar({
    pessoa: pessoas.ana,
    solicitante: "matheus@humana.demo",
    posto: "Posto Centro",
    motivo: "Cobertura de férias",
    funcao: "Técnico de Enfermagem",
    inicio: dia(-20),
    fim: dia(-18),
    valorDia: 18000,
    status: "PAGA",
    ausente: pessoas.carlos,
    pagamento: dia(-17),
  });
  await lancar({
    pessoa: pessoas.ana,
    solicitante: "erickson@humana.demo",
    posto: "Posto Norte",
    motivo: "Demanda extra",
    funcao: "Técnico de Enfermagem",
    inicio: dia(-20),
    valorDia: 18000,
    status: "A_PAGAR",
  });
  await lancar({
    pessoa: pessoas.joao,
    solicitante: "beatriz@humana.demo",
    posto: "Posto Centro",
    motivo: "Cobertura de falta",
    funcao: "Cuidador de Idosos",
    inicio: dia(-20),
    valorDia: 16000,
    status: "A_PAGAR",
    ausente: pessoas.fernanda,
  });
  await lancar({
    pessoa: pessoas.camila,
    solicitante: "fabiano@humana.demo",
    posto: "UBS Jardim das Flores",
    motivo: "Cobertura de folga",
    funcao: "Técnico de Enfermagem",
    inicio: dia(-5),
    valorDia: 17000,
    status: "A_PAGAR",
    ausente: pessoas.paulo,
  });
  await lancar({
    pessoa: pessoas.camila,
    solicitante: "lucimar@humana.demo",
    posto: "UBS Jardim das Flores",
    motivo: "Cobertura de folga",
    funcao: "Técnico de Enfermagem",
    inicio: dia(-5),
    fim: dia(-4),
    valorDia: 17000,
    status: "A_PAGAR",
    ausente: pessoas.paulo,
    override: "Escala complementar autorizada pela coordenação, com ciência do DP, para o mesmo posto neste dia.",
  });
  await lancar({
    pessoa: pessoas.roberto,
    solicitante: "lucimar@humana.demo",
    posto: "Hospital Dia Humana",
    motivo: "Cobertura de atestado",
    funcao: "Enfermeiro",
    inicio: dia(-2),
    fim: dia(-1),
    valorDia: 20000,
    status: "A_PAGAR",
    ausente: pessoas.carlos,
    validade: "VALIDO",
    notas: "Atestado legível na demonstração. Conferido por Eliane.",
    anexo: { arquivo: pdfNome, mime: "application/pdf", nome: "atestado-carlos.pdf", tamanho: pdfTamanho, por: "eliane@humana.demo", conteudo: pdf },
  });
  await lancar({
    pessoa: pessoas.patricia,
    solicitante: "daniel.noturno@humana.demo",
    posto: "Residencial Vila Nova",
    motivo: "Falta por atestado",
    funcao: "Cuidador de Idosos",
    inicio: dia(0),
    valorDia: 19000,
    status: "A_PAGAR",
    ausente: pessoas.fernanda,
    validade: "PENDENTE",
    observacao: "Pedido do Daniel no WhatsApp. A Eliane lançou; a foto ainda aguarda a conferência do atestado.",
    anexo: { arquivo: pngNome, mime: "image/png", nome: "foto-atestado-fernanda.png", tamanho: png.length, por: "eliane@humana.demo", conteudo: png },
  });
  await lancar({
    pessoa: pessoas.joao,
    solicitante: "beatriz@humana.demo",
    posto: "Clínica Esperança",
    motivo: "Cobertura de atestado",
    funcao: "Cuidador de Idosos",
    inicio: dia(-8),
    valorDia: 16000,
    status: "A_PAGAR",
    ausente: pessoas.paulo,
    validade: "PENDENTE",
    observacao: "Registro legado da planilha, sem a imagem do atestado. Serve para o relatório de verificação.",
  });
  await lancar({
    pessoa: pessoas.helena,
    solicitante: "matheus@humana.demo",
    posto: "Posto Sul",
    motivo: "Cobertura de férias",
    funcao: "Recepcionista",
    inicio: dia(-15),
    fim: dia(-14),
    valorDia: 17500,
    status: "PAGA",
    ausente: pessoas.carlos,
    pagamento: dia(-13),
  });
  await lancar({
    pessoa: pessoas.marcos,
    solicitante: "fabiano@humana.demo",
    posto: "Posto Norte",
    motivo: "Cobertura de folga",
    funcao: "Motorista",
    inicio: dia(-12),
    valorDia: 15000,
    status: "PAGA",
    ausente: pessoas.fernanda,
    pagamento: dia(-11),
  });
  await lancar({
    pessoa: pessoas.sueli,
    solicitante: "erickson@humana.demo",
    posto: "Hospital Dia Humana",
    motivo: "Demanda extra",
    funcao: "Cozinheiro",
    inicio: dia(-7),
    valorDia: 21000,
    status: "PAGA",
    pagamento: dia(-6),
  });
  await lancar({
    pessoa: pessoas.ana,
    solicitante: "matheus@humana.demo",
    posto: "Posto Sul",
    motivo: "Demanda extra",
    funcao: "Técnico de Enfermagem",
    inicio: dia(2),
    valorDia: 18000,
    status: "A_PAGAR",
    observacao: "Pedido do Matheus no WhatsApp, lançado pela Eliane.",
  });
  await lancar({
    pessoa: pessoas.roberto,
    solicitante: "matheus@humana.demo",
    posto: "Posto Norte",
    motivo: "Treinamento",
    funcao: "Enfermeiro",
    inicio: adicionarDias(inicioMesAnterior, 1),
    valorDia: 20000,
    status: "PAGA",
    pagamento: adicionarDias(inicioMesAnterior, 2),
  });
  await lancar({
    pessoa: pessoas.marcos,
    solicitante: "fabiano@humana.demo",
    posto: "Clínica Esperança",
    motivo: "Demanda extra",
    funcao: "Motorista",
    inicio: adicionarDias(inicioMesAnterior, 8),
    valorDia: 15000,
    status: "PAGA",
    pagamento: adicionarDias(inicioMesAnterior, 9),
  });
  await lancar({
    pessoa: pessoas.helena,
    solicitante: "beatriz@humana.demo",
    posto: "Residencial Vila Nova",
    motivo: "Cobertura de folga",
    funcao: "Recepcionista",
    inicio: adicionarDias(inicioMesAnterior, 15),
    valorDia: 17500,
    status: "PAGA",
    ausente: pessoas.fernanda,
    pagamento: adicionarDias(inicioMesAnterior, 16),
  });
  await lancar({
    pessoa: pessoas.sueli,
    solicitante: "lucimar@humana.demo",
    posto: "Posto Sul",
    motivo: "Cobertura de falta",
    funcao: "Cozinheiro",
    inicio: adicionarDias(inicioMesAnterior, 24),
    valorDia: 21000,
    status: "PAGA",
    ausente: pessoas.paulo,
    pagamento: adicionarDias(inicioMesAnterior, 25),
  });

  const diarias = await prisma.diaria.findMany({ include: { pessoa: true, dias: true, anexos: true } });
  const coberturas: Cobertura[] = diarias
    .filter((diaria) => diaria.status !== "CANCELADA" && diaria.status !== "RECUSADA")
    .map((diaria) => ({
      diariaId: diaria.id,
      cpf: diaria.pessoa.cpf ?? "",
      posto: diaria.posto,
      pessoaNome: diaria.pessoa.nome,
      datas: diaria.dias.map((diaCoberto) => diaCoberto.data),
      status: diaria.status,
      override: Boolean(diaria.overrideJustificativa),
    }));
  const pares = listarParesDuplicados(coberturas);
  const exatos = pares.filter((par) => par.tipo === "EXATO");
  if (exatos.length !== 1) {
    throw new Error(`A demonstração precisa de exatamente 1 duplicidade exata. Encontradas: ${exatos.length}.`);
  }
  if (!pares.some((par) => par.tipo === "MESMA_PESSOA_OUTRO_POSTO")) {
    throw new Error("Faltou o alerta da mesma pessoa em outro posto.");
  }
  if (!pares.some((par) => par.tipo === "MESMO_POSTO_OUTRA_PESSOA")) {
    throw new Error("Faltou o alerta de dois diaristas no mesmo posto.");
  }
  const atestados = diarias.filter((diaria) => diaria.exigeAtestado);
  if (atestados.filter((diaria) => diaria.anexos.length > 0).length < 2 || atestados.filter((diaria) => diaria.anexos.length === 0).length < 1) {
    throw new Error("A demonstração precisa de atestados com e sem anexo.");
  }

  console.log("Seed concluído.");
  console.log(`Senha de demonstração: ${SENHA_DEMO}`);
  for (const conta of CONTAS_DEMO) console.log(`- ${conta.nome} (${conta.papel}): ${conta.email}`);
  console.log("CPFs fictícios:", Object.values(CPFS).join(", "));
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
