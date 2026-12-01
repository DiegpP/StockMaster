import { describe, expect, it } from "vitest";
import {
  computeSaleTotals,
  taxRateToBp,
} from "../src/lib/calculations";
import { fromCents, toCents } from "../src/lib/money";

describe("computeSaleTotals", () => {
  it("calcula subtotal, impuesto y total sin descuento", () => {
    const result = computeSaleTotals(
      [
        { unitPrice: 10_000, unitCost: 6_000, quantity: 2 },
        { unitPrice: 5_000, unitCost: 2_000, quantity: 1 },
      ],
      0,
      1900,
    );

    expect(result.subtotal).toBe(25_000);
    expect(result.discount).toBe(0);
    expect(result.tax).toBe(4_750);
    expect(result.total).toBe(29_750);
    expect(result.cost).toBe(14_000);
    expect(result.margin).toBe(11_000);
  });

  it("aplica el descuento antes del impuesto", () => {
    const result = computeSaleTotals(
      [{ unitPrice: 20_000, unitCost: 8_000, quantity: 1 }],
      5_000,
      1900,
    );

    expect(result.subtotal).toBe(20_000);
    expect(result.discount).toBe(5_000);
    expect(result.tax).toBe(2_850);
    expect(result.total).toBe(17_850);
    expect(result.margin).toBe(7_000);
  });

  it("nunca descuenta más que el subtotal", () => {
    const result = computeSaleTotals(
      [{ unitPrice: 10_000, unitCost: 3_000, quantity: 1 }],
      99_999,
      1900,
    );

    expect(result.discount).toBe(10_000);
    expect(result.tax).toBe(0);
    expect(result.total).toBe(0);
    expect(result.margin).toBe(-3_000);
  });

  it("ignora descuentos negativos y limita la tasa de impuesto", () => {
    const result = computeSaleTotals(
      [{ unitPrice: 10_000, unitCost: 4_000, quantity: 1 }],
      -500,
      9_000,
    );

    expect(result.discount).toBe(0);
    expect(result.tax).toBe(5_000);
    expect(result.total).toBe(15_000);
  });

  it("redondea el impuesto al centavo más cercano", () => {
    const result = computeSaleTotals(
      [{ unitPrice: 999, unitCost: 0, quantity: 1 }],
      0,
      1900,
    );

    expect(result.tax).toBe(190);
    expect(result.total).toBe(1_189);
  });
});

describe("utilidades de dinero", () => {
  it("convierte unidades a centavos sin errores de punto flotante", () => {
    expect(toCents(189_900)).toBe(18_990_000);
    expect(toCents(19.99)).toBe(1_999);
    expect(toCents(0.1 + 0.2)).toBe(30);
  });

  it("convierte centavos a unidades", () => {
    expect(fromCents(18_990_000)).toBe(189_900);
    expect(fromCents(1_999)).toBe(19.99);
  });

  it("convierte porcentajes de IVA a puntos base", () => {
    expect(taxRateToBp(19)).toBe(1900);
    expect(taxRateToBp(5)).toBe(500);
    expect(taxRateToBp(0)).toBe(0);
  });
});
