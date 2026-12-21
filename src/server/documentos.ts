import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { formatarDataHoraSP } from "@/domain/dates";
import { formatarBRLTexto } from "@/domain/money";
import type { LinhaPagamento } from "./consultas";

export type MetaRelatorio = {
  titulo: string;
  periodo: string;
  status: string;
  geradoPor: string;
};

function bufferPdf(desenhar: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 32 });
    const pedacos: Buffer[] = [];
    doc.on("data", (pedaco: Buffer) => pedacos.push(pedaco));
    doc.on("end", () => resolve(Buffer.concat(pedacos)));
    doc.on("error", reject);
    desenhar(doc);
    doc.end();
  });
}

export function pdfPagamentos(linhas: LinhaPagamento[], meta: MetaRelatorio): Promise<Buffer> {
  const total = linhas.reduce((soma, linha) => soma + linha.totalCentavos, 0);
  return bufferPdf((doc) => {
    doc.fillColor("#0e4b3c").fontSize(18).text("Humana", { continued: true }).fillColor("#1c2430").text("  ·  Diárias");
    doc.moveDown(0.2);
    doc.fontSize(13).text(meta.titulo);
    doc.fontSize(9).fillColor("#5e6872");
    doc.text(`Destinatário: Sr. Alberto — Financeiro`);
    doc.text(`Período: ${meta.periodo}    Situação: ${meta.status}`);
    doc.text(`Gerado em ${formatarDataHoraSP(new Date())} (America/Sao_Paulo) por ${meta.geradoPor}`);
    doc.fillColor("#1c2430").fontSize(11).text(`Total do relatório: ${formatarBRLTexto(total)}  ·  ${linhas.length} lançamento(s)`);
    doc.moveDown(0.6);

    const colunas = [
      { titulo: "Diarista", largura: 100 },
      { titulo: "CPF", largura: 78 },
      { titulo: "Banco", largura: 68 },
      { titulo: "Chave Pix", largura: 130 },
      { titulo: "Posto", largura: 88 },
      { titulo: "Período", largura: 108 },
      { titulo: "Total", largura: 62 },
      { titulo: "Atestado", largura: 62 },
      { titulo: "PGTO", largura: 58 },
    ];

    const desenharCabecalho = () => {
      const y = doc.y;
      let x = doc.page.margins.left;
      doc.fontSize(8).fillColor("#ffffff");
      doc.rect(x, y, colunas.reduce((s, c) => s + c.largura, 0), 16).fill("#0e4b3c");
      colunas.forEach((coluna) => {
        doc.fillColor("#ffffff").text(coluna.titulo, x + 3, y + 4, { width: coluna.largura - 6, lineBreak: false });
        x += coluna.largura;
      });
      doc.y = y + 18;
      doc.fillColor("#1c2430");
    };

    desenharCabecalho();
    linhas.forEach((linha, indice) => {
      if (doc.y > 520) {
        doc.addPage();
        desenharCabecalho();
      }
      const valores = [
        linha.diarista,
        linha.cpf,
        linha.banco,
        linha.chavePix,
        linha.posto,
        linha.periodo,
        formatarBRLTexto(linha.totalCentavos),
        linha.atestado,
        linha.rotuloPagamento ?? "—",
      ];
      const y = doc.y;
      if (indice % 2 === 0) {
        doc.rect(doc.page.margins.left, y - 1, colunas.reduce((s, c) => s + c.largura, 0), 18).fill("#f6f1e6");
      }
      let x = doc.page.margins.left;
      doc.fillColor("#1c2430").fontSize(7.5);
      valores.forEach((valor, coluna) => {
        doc.text(String(valor), x + 3, y + 3, { width: colunas[coluna].largura - 6, height: 14, ellipsis: true, lineBreak: false });
        x += colunas[coluna].largura;
      });
      doc.y = y + 18;
    });

    if (linhas.length === 0) {
      doc.fontSize(10).text("Nenhuma diária encontrada com os filtros informados.");
    }
  });
}

export async function planilhaBuffer(
  aba: string,
  titulo: string,
  colunas: { header: string; key: string; width: number }[],
  linhas: Record<string, string | number>[],
): Promise<Buffer> {
  const pasta = new ExcelJS.Workbook();
  pasta.creator = "Humana Diárias";
  const folha = pasta.addWorksheet(aba);
  folha.addRow([titulo]);
  folha.mergeCells(1, 1, 1, colunas.length);
  folha.getRow(1).font = { bold: true, size: 16, color: { argb: "FF0E4B3C" } };
  folha.addRow([`Gerado em ${formatarDataHoraSP(new Date())} (America/Sao_Paulo)`]);
  folha.addRow([]);
  const cabecalho = folha.addRow(colunas.map((coluna) => coluna.header));
  cabecalho.font = { bold: true, color: { argb: "FFFFFFFF" } };
  cabecalho.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E4B3C" } };
  for (const linha of linhas) {
    const adicionada = folha.addRow(colunas.map((coluna) => linha[coluna.key] ?? ""));
    const indiceTotal = colunas.findIndex((coluna) => coluna.key === "totalNumero");
    if (indiceTotal >= 0) adicionada.getCell(indiceTotal + 1).numFmt = "#,##0.00";
  }
  colunas.forEach((coluna, indice) => {
    folha.getColumn(indice + 1).width = coluna.width;
  });
  folha.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: colunas.length } };
  folha.views = [{ state: "frozen", ySplit: 4 }];
  const saida = await pasta.xlsx.writeBuffer();
  return Buffer.from(saida);
}

export function linhasPagamentoPlanilha(linhas: LinhaPagamento[]): Record<string, string | number>[] {
  return linhas.map((linha) => ({
    diarista: linha.diarista,
    cpf: linha.cpf,
    banco: linha.banco,
    pix: linha.chavePix,
    posto: linha.posto,
    periodo: linha.periodo,
    funcao: linha.funcao,
    motivo: linha.motivo,
    solicitante: linha.solicitante,
    quantidade: linha.quantidade,
    valorDia: linha.valorDiaCentavos / 100,
    totalNumero: linha.totalCentavos / 100,
    total: formatarBRLTexto(linha.totalCentavos),
    status: linha.statusLabel,
    pgto: linha.rotuloPagamento ?? "",
    baixadoPor: linha.pagoPor ?? "",
    atestado: linha.atestado,
  }));
}

export const COLUNAS_PAGAMENTO = [
  { header: "Diarista", key: "diarista", width: 28 },
  { header: "CPF", key: "cpf", width: 16 },
  { header: "Banco", key: "banco", width: 18 },
  { header: "Chave Pix", key: "pix", width: 36 },
  { header: "Posto", key: "posto", width: 24 },
  { header: "Período", key: "periodo", width: 28 },
  { header: "Função", key: "funcao", width: 24 },
  { header: "Motivo", key: "motivo", width: 24 },
  { header: "Solicitante", key: "solicitante", width: 22 },
  { header: "Dias", key: "quantidade", width: 10 },
  { header: "Valor do dia", key: "valorDia", width: 14 },
  { header: "Total (número)", key: "totalNumero", width: 16 },
  { header: "Total", key: "total", width: 16 },
  { header: "Situação", key: "status", width: 22 },
  { header: "PGTO", key: "pgto", width: 12 },
  { header: "Baixa por", key: "baixadoPor", width: 22 },
  { header: "Atestado", key: "atestado", width: 16 },
];
