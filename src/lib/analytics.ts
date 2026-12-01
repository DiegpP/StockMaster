import { addDays, dateKey, formatShortDate, startOfDay } from "@/lib/dates";
import type { DailyPointDTO, TopProductDTO } from "@/lib/types";

export type StatsSale = {
  total: number;
  subtotal: number;
  discount: number;
  tax: number;
  paymentMethod: string;
  createdAt: Date;
  items: {
    quantity: number;
    unitPrice: number;
    unitCost: number;
    productId: number;
    product: { name: string; sku: string };
  }[];
};

export function saleMargin(sale: StatsSale): number {
  const cost = sale.items.reduce(
    (sum, item) => sum + item.unitCost * item.quantity,
    0,
  );
  return sale.subtotal - sale.discount - cost;
}

export function summarizeSales(sales: StatsSale[]) {
  const revenue = sales.reduce((sum, sale) => sum + sale.total, 0);
  const units = sales.reduce(
    (sum, sale) => sum + sale.items.reduce((qty, item) => qty + item.quantity, 0),
    0,
  );
  const discount = sales.reduce((sum, sale) => sum + sale.discount, 0);
  const tax = sales.reduce((sum, sale) => sum + sale.tax, 0);
  const cost = sales.reduce(
    (sum, sale) =>
      sum + sale.items.reduce((value, item) => value + item.unitCost * item.quantity, 0),
    0,
  );
  const margin = sales.reduce((sum, sale) => sum + saleMargin(sale), 0);

  return {
    revenue,
    sales: sales.length,
    units,
    discount,
    tax,
    cost,
    margin,
    avgTicket: sales.length > 0 ? Math.round(revenue / sales.length) : 0,
  };
}

export function dailySeries(
  sales: StatsSale[],
  from: Date,
  to: Date,
  includeMargin = true,
): DailyPointDTO[] {
  const buckets = new Map<string, { revenue: number; sales: number; margin: number }>();

  for (const sale of sales) {
    const key = dateKey(new Date(sale.createdAt));
    const existing = buckets.get(key);
    if (existing) {
      existing.revenue += sale.total;
      existing.sales += 1;
      existing.margin += saleMargin(sale);
    } else {
      buckets.set(key, {
        revenue: sale.total,
        sales: 1,
        margin: saleMargin(sale),
      });
    }
  }

  const points: DailyPointDTO[] = [];
  let cursor = startOfDay(from);
  const last = startOfDay(to);

  while (cursor <= last) {
    const key = dateKey(cursor);
    const bucket = buckets.get(key);
    points.push({
      date: key,
      label: formatShortDate(cursor),
      revenue: bucket?.revenue ?? 0,
      sales: bucket?.sales ?? 0,
      ...(includeMargin ? { margin: bucket?.margin ?? 0 } : {}),
    });
    cursor = addDays(cursor, 1);
  }

  return points;
}

export function topProducts(
  sales: StatsSale[],
  limit = 8,
  includeMargin = true,
): TopProductDTO[] {
  const map = new Map<
    number,
    { name: string; sku: string; quantity: number; revenue: number; margin: number }
  >();

  for (const sale of sales) {
    for (const item of sale.items) {
      const current = map.get(item.productId) ?? {
        name: item.product.name,
        sku: item.product.sku,
        quantity: 0,
        revenue: 0,
        margin: 0,
      };
      current.quantity += item.quantity;
      current.revenue += item.unitPrice * item.quantity;
      current.margin += (item.unitPrice - item.unitCost) * item.quantity;
      map.set(item.productId, current);
    }
  }

  return [...map.entries()]
    .map(([productId, value]) => ({
      productId,
      name: value.name,
      sku: value.sku,
      quantity: value.quantity,
      revenue: value.revenue,
      ...(includeMargin ? { margin: value.margin } : {}),
    }))
    .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
    .slice(0, limit);
}

export function paymentBreakdown(sales: StatsSale[]) {
  const map = new Map<string, { count: number; total: number }>();

  for (const sale of sales) {
    const current = map.get(sale.paymentMethod) ?? { count: 0, total: 0 };
    current.count += 1;
    current.total += sale.total;
    map.set(sale.paymentMethod, current);
  }

  return [...map.entries()].map(([method, value]) => ({
    method,
    count: value.count,
    total: value.total,
  }));
}
