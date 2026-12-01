import { randomUUID } from "crypto";
import { AppError } from "@/lib/api";
import { computeSaleTotals } from "@/lib/calculations";
import { toCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { saleInclude } from "@/lib/serializers";
import type { SaleInput } from "@/lib/validators";

/**
 * Crea una venta de forma atómica:
 * 1. Agrupa líneas repetidas.
 * 2. Verifica stock con una actualización condicional (stock >= cantidad).
 * 3. Registra la venta, sus ítems y los movimientos de salida.
 * Si algo falla, toda la transacción se revierte.
 */
export async function createSale(input: SaleInput, userId: number) {
  const grouped = new Map<number, number>();
  for (const item of input.items) {
    grouped.set(item.productId, (grouped.get(item.productId) ?? 0) + item.quantity);
  }

  const productIds = [...grouped.keys()];

  return prisma.$transaction(
    async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, active: true },
      });

      if (products.length !== productIds.length) {
        throw new AppError(
          "Uno o más productos no existen o están archivados. Actualiza el catálogo.",
          400,
        );
      }

      const productMap = new Map(products.map((product) => [product.id, product]));

      const lines = [...grouped.entries()].map(([productId, quantity]) => {
        const product = productMap.get(productId)!;
        return {
          product,
          quantity,
          unitPrice: product.salePrice,
          unitCost: product.purchasePrice,
          lineTotal: product.salePrice * quantity,
        };
      });

      const totals = computeSaleTotals(
        lines.map((line) => ({
          unitPrice: line.unitPrice,
          unitCost: line.unitCost,
          quantity: line.quantity,
        })),
        toCents(input.discount),
        input.taxRateBp,
      );

      let cashReceived: number | null = null;
      let change: number | null = null;

      if (input.paymentMethod === "EFECTIVO" && input.cashReceived !== undefined) {
        cashReceived = toCents(input.cashReceived);
        if (cashReceived < totals.total) {
          throw new AppError(
            "El efectivo recibido es insuficiente para cubrir el total.",
            422,
            { total: totals.total, cashReceived },
          );
        }
        change = cashReceived - totals.total;
      }

      // Descuento atómico: solo se actualiza si hay stock suficiente.
      for (const line of lines) {
        const updated = await tx.product.updateMany({
          where: {
            id: line.product.id,
            active: true,
            stock: { gte: line.quantity },
          },
          data: { stock: { decrement: line.quantity } },
        });

        if (updated.count === 0) {
          throw new AppError(
            `Stock insuficiente para "${line.product.name}". Disponible: ${line.product.stock}.`,
            409,
            {
              productId: line.product.id,
              available: line.product.stock,
              requested: line.quantity,
            },
          );
        }
      }

      const sale = await tx.sale.create({
        data: {
          code: `TMP-${randomUUID()}`,
          subtotal: totals.subtotal,
          discount: totals.discount,
          taxRateBp: input.taxRateBp,
          tax: totals.tax,
          total: totals.total,
          paymentMethod: input.paymentMethod,
          cashReceived,
          change,
          userId,
          items: {
            create: lines.map((line) => ({
              productId: line.product.id,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              unitCost: line.unitCost,
              lineTotal: line.lineTotal,
            })),
          },
        },
      });

      const code = `V-${String(sale.id).padStart(6, "0")}`;
      await tx.sale.update({ where: { id: sale.id }, data: { code } });

      await tx.stockMovement.createMany({
        data: lines.map((line) => ({
          productId: line.product.id,
          type: "SALIDA",
          quantity: line.quantity,
          previousStock: line.product.stock,
          newStock: line.product.stock - line.quantity,
          reason: `Venta ${code}`,
          userId,
          saleId: sale.id,
        })),
      });

      return tx.sale.findUniqueOrThrow({
        where: { id: sale.id },
        include: saleInclude,
      });
    },
    { maxWait: 5_000, timeout: 15_000 },
  );
}

/**
 * Anula una venta y reintegra el stock de todos sus ítems.
 * Genera movimientos de ENTRADA auditables ligados a la venta.
 */
export async function cancelSale(saleId: number, reason: string, userId: number) {
  return prisma.$transaction(
    async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id: saleId },
        include: { items: { include: { product: true } } },
      });

      if (!sale) {
        throw new AppError("La venta no existe.", 404);
      }

      if (sale.status === "ANULADA") {
        throw new AppError("Esta venta ya fue anulada.", 409);
      }

      for (const item of sale.items) {
        const updatedProduct = await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: "ENTRADA",
            quantity: item.quantity,
            previousStock: updatedProduct.stock - item.quantity,
            newStock: updatedProduct.stock,
            reason: `Anulación ${sale.code}: ${reason}`,
            userId,
            saleId: sale.id,
          },
        });
      }

      return tx.sale.update({
        where: { id: sale.id },
        data: {
          status: "ANULADA",
          cancelReason: reason,
          cancelledAt: new Date(),
        },
        include: saleInclude,
      });
    },
    { maxWait: 5_000, timeout: 15_000 },
  );
}
