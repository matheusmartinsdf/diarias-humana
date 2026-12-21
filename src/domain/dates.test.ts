import { describe, expect, it } from "vitest";
import { enumerarDias, formatarDataBR, formatarPeriodo, hojeSaoPaulo, rotuloPgto } from "./dates";

describe("datas", () => {
  it("conta os dias inclusive e atravessa mês e ano bissexto", () => {
    expect(enumerarDias("2026-01-31", "2026-02-02")).toEqual({
      ok: true,
      dias: ["2026-01-31", "2026-02-01", "2026-02-02"],
    });
    expect(enumerarDias("2024-02-28", "2024-03-01")).toEqual({
      ok: true,
      dias: ["2024-02-28", "2024-02-29", "2024-03-01"],
    });
    expect(enumerarDias("2026-02-28", "2026-03-01")).toEqual({
      ok: true,
      dias: ["2026-02-28", "2026-03-01"],
    });
  });

  it("rejeita ordem invertida, data inexistente e período longo", () => {
    expect(enumerarDias("2026-05-10", "2026-05-09")).toMatchObject({ ok: false, motivo: "ordem" });
    expect(enumerarDias("2026-02-31", "2026-03-01")).toMatchObject({ ok: false, motivo: "invalida" });
    expect(enumerarDias("2026-01-01", "2026-04-01")).toMatchObject({ ok: false, motivo: "longo" });
  });

  it("formata período e rótulo de pagamento no padrão do grupo", () => {
    expect(formatarDataBR("2026-12-05")).toBe("05/12/2026");
    expect(formatarPeriodo("2026-12-05", "2026-12-05")).toBe("05/12/2026");
    expect(formatarPeriodo("2026-12-05", "2026-12-07")).toBe("05/12/2026 a 07/12/2026");
    expect(rotuloPgto("2026-12-05")).toBe("PGTO 05.12");
  });

  it("resolve o dia de hoje em America/Sao_Paulo", () => {
    const pertoDaMeiaNoiteUtc = new Date("2026-12-16T02:30:00.000Z");
    expect(hojeSaoPaulo(pertoDaMeiaNoiteUtc)).toBe("2026-12-15");
    expect(hojeSaoPaulo(new Date("2026-12-16T15:00:00.000Z"))).toBe("2026-12-16");
  });
});
