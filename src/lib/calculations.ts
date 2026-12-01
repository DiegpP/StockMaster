export type SaleTotalsInput = {
  unitPrice: number;
  unitCost: number;
  quantity: number;
};

export type SaleTotals = {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  cost: number;
  margin: number;
};

/**
 * Calcula los totales de una venta en centavos.
 * El descuento nunca supera el subtotal y el impuesto se aplica
 * sobre la base después del descuento.
 */
export function computeSaleTotals(
  items: SaleTotalsInput[],
  discountCents: number,
  taxRateBp: number,
): SaleTotals {
  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );
  const cost = items.reduce(
    (sum, item) => sum + item.unitCost * item.quantity,
    0,
  );
  const discount = Math.min(Math.max(0, Math.round(discountCents)), subtotal);
  const taxable = subtotal - discount;
  const safeRate = Math.min(Math.max(0, Math.round(taxRateBp)), 5000);
  const tax = Math.round((taxable * safeRate) / 10_000);
  const total = taxable + tax;
  const margin = taxable - cost;

  return { subtotal, discount, tax, total, cost, margin };
}

/** Redondea el porcentaje de IVA recibido como unidades (19 -> 1900 bp). */
export function taxRateToBp(rate: number): number {
  return Math.round(rate * 100);
}
