import type { Prisma } from "@prisma/client";
import type { Role } from "@/lib/constants";
import type {
  MovementDTO,
  ProductDTO,
  SaleDTO,
  SaleItemDTO,
} from "@/lib/types";

export type ProductWithCategory = Prisma.ProductGetPayload<{
  include: { category: true };
}>;

export type MovementWithRelations = Prisma.StockMovementGetPayload<{
  include: { product: true; user: true; sale: true };
}>;

export type SaleWithRelations = Prisma.SaleGetPayload<{
  include: {
    user: true;
    items: { include: { product: true } };
  };
}>;

export function serializeProduct(product: ProductWithCategory, role: Role): ProductDTO {
  return {
    id: product.id,
    sku: product.sku,
    barcode: product.barcode,
    name: product.name,
    categoryId: product.categoryId,
    categoryName: product.category.name,
    ...(role === "ADMIN" ? { purchasePrice: product.purchasePrice } : {}),
    salePrice: product.salePrice,
    stock: product.stock,
    minStock: product.minStock,
    active: product.active,
    lowStock: product.stock <= product.minStock,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export function serializeMovement(movement: MovementWithRelations): MovementDTO {
  return {
    id: movement.id,
    productId: movement.productId,
    productName: movement.product.name,
    sku: movement.product.sku,
    type: movement.type as MovementDTO["type"],
    quantity: movement.quantity,
    previousStock: movement.previousStock,
    newStock: movement.newStock,
    reason: movement.reason,
    userName: movement.user?.name ?? null,
    saleCode: movement.sale?.code ?? null,
    createdAt: movement.createdAt.toISOString(),
  };
}

export function serializeSale(sale: SaleWithRelations, role: Role): SaleDTO {
  const items: SaleItemDTO[] = sale.items.map((item) => ({
    id: item.id,
    productId: item.productId,
    productName: item.product.name,
    sku: item.product.sku,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    ...(role === "ADMIN" ? { unitCost: item.unitCost } : {}),
    lineTotal: item.lineTotal,
  }));

  return {
    id: sale.id,
    code: sale.code,
    subtotal: sale.subtotal,
    discount: sale.discount,
    taxRateBp: sale.taxRateBp,
    tax: sale.tax,
    total: sale.total,
    paymentMethod: sale.paymentMethod as SaleDTO["paymentMethod"],
    status: sale.status as SaleDTO["status"],
    cashReceived: sale.cashReceived,
    change: sale.change,
    cancelReason: sale.cancelReason,
    cancelledAt: sale.cancelledAt?.toISOString() ?? null,
    createdAt: sale.createdAt.toISOString(),
    userName: sale.user.name,
    itemCount: sale.items.reduce((sum, item) => sum + item.quantity, 0),
    items,
  };
}

export const saleInclude = {
  user: true,
  items: { include: { product: true } },
} satisfies Prisma.SaleInclude;

export const movementInclude = {
  product: true,
  user: true,
  sale: true,
} satisfies Prisma.StockMovementInclude;
