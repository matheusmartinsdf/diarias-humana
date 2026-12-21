import { deflateSync, crc32 } from "node:zlib";

const FONTE: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function bloco(tipo: string, dados: Buffer) {
  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32BE(dados.length, 0);
  const nome = Buffer.from(tipo);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([nome, dados])), 0);
  return Buffer.concat([tamanho, nome, dados, crc]);
}

export function desenharAtestadoPng(): Buffer {
  const largura = 720;
  const altura = 460;
  const cru = Buffer.alloc((largura * 3 + 1) * altura);
  const pintar = (x: number, y: number, cor: [number, number, number]) => {
    if (x < 0 || y < 0 || x >= largura || y >= altura) return;
    const indice = y * (largura * 3 + 1) + 1 + x * 3;
    cru[indice] = cor[0];
    cru[indice + 1] = cor[1];
    cru[indice + 2] = cor[2];
  };
  const retangulo = (x: number, y: number, w: number, h: number, cor: [number, number, number]) => {
    for (let yy = y; yy < y + h; yy += 1) {
      for (let xx = x; xx < x + w; xx += 1) pintar(xx, yy, cor);
    }
  };
  const texto = (frase: string, x: number, y: number, escala: number, cor: [number, number, number]) => {
    let cursor = x;
    for (const letra of frase) {
      const glifo = FONTE[letra] ?? FONTE[" "];
      for (let linha = 0; linha < 7; linha += 1) {
        for (let coluna = 0; coluna < 5; coluna += 1) {
          if (glifo[linha][coluna] !== "1") continue;
          retangulo(cursor + coluna * escala, y + linha * escala, escala, escala, cor);
        }
      }
      cursor += 6 * escala;
    }
  };

  retangulo(0, 0, largura, altura, [243, 239, 228]);
  retangulo(36, 32, largura - 72, altura - 64, [255, 253, 248]);
  retangulo(36, 32, largura - 72, 74, [14, 75, 60]);
  texto("ATESTADO", 64, 52, 5, [255, 253, 248]);
  texto("HUMANA  DEMO", 64, 140, 3, [14, 75, 60]);
  texto("DOCUMENTO FICTICIO", 64, 180, 2, [94, 104, 114]);
  retangulo(64, 230, 420, 10, [228, 217, 198]);
  retangulo(64, 256, 360, 10, [228, 217, 198]);
  retangulo(64, 282, 300, 10, [228, 217, 198]);
  retangulo(520, 150, 120, 120, [248, 235, 227]);
  retangulo(568, 168, 24, 84, [184, 80, 42]);
  retangulo(538, 198, 84, 24, [184, 80, 42]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloco("IHDR", ihdr),
    bloco("IDAT", deflateSync(cru)),
    bloco("IEND", Buffer.alloc(0)),
  ]);
}
