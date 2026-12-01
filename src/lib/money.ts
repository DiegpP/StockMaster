const currencyFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat("es-CO");

/** Convierte un valor en unidades monetarias (p. ej. 189900) a centavos. */
export function toCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

/** Convierte centavos a unidades monetarias para inputs. */
export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function formatMoney(cents: number): string {
  return currencyFormatter.format((Number.isFinite(cents) ? cents : 0) / 100);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

const percentFormatter = (decimals: number) =>
  new Intl.NumberFormat("es-CO", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export function formatPercent(value: number, decimals = 0): string {
  return `${percentFormatter(decimals).format(Number.isFinite(value) ? value : 0)} %`;
}
