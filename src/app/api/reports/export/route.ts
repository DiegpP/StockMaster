import { NextRequest, NextResponse } from "next/server";
import { AppError, handleApiError, requireUser } from "@/lib/api";
import { dateKey, parseDateRange } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { movementInclude, saleInclude } from "@/lib/serializers";

const BOM = "\uFEFF";
const BATCH_SIZE = 500;
const FLUSH_AT = 16_384;

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function csvRow(values: (string | number | null | undefined)[]): string {
  return values.map(csvCell).join(",") + "\n";
}

function money(cents: number | null | undefined): string {
  return ((cents ?? 0) / 100).toFixed(2);
}

/** Une las filas en bloques para no enviar un chunk por celda. */
async function* encodeCsv(
  header: string[],
  rows: AsyncGenerator<(string | number)[], void, unknown>,
): AsyncGenerator<string> {
  yield `${BOM}${csvRow(header)}`;
  let buffer = "";
  for await (const row of rows) {
    buffer += csvRow(row);
    if (buffer.length >= FLUSH_AT) {
      yield buffer;
      buffer = "";
    }
  }
  if (buffer) yield buffer;
}

async function* saleRows(from: Date, to: Date) {
  let cursor: number | undefined;
  for (;;) {
    const batch = await prisma.sale.findMany({
      where: { createdAt: { gte: from, lte: to } },
      include: saleInclude,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: BATCH_SIZE,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (batch.length === 0) return;

    for (const sale of batch) {
      const cost = sale.items.reduce(
        (sum, item) => sum + item.unitCost * item.quantity,
        0,
      );
      const margin = sale.subtotal - sale.discount - cost;
      yield [
        sale.code,
        sale.createdAt.toISOString(),
        sale.status,
        sale.paymentMethod,
        sale.user.name,
        sale.items.reduce((sum, item) => sum + item.quantity, 0),
        money(sale.subtotal),
        money(sale.discount),
        money(sale.tax),
        money(sale.total),
        money(cost),
        money(margin),
        sale.cancelReason ?? "",
      ];
    }

    cursor = batch[batch.length - 1].id;
    if (batch.length < BATCH_SIZE) return;
  }
}

async function* productRows() {
  let cursor: number | undefined;
  for (;;) {
    const batch = await prisma.product.findMany({
      include: { category: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (batch.length === 0) return;

    for (const product of batch) {
      yield [
        product.sku,
        product.barcode ?? "",
        product.name,
        product.category.name,
        money(product.purchasePrice),
        money(product.salePrice),
        product.stock,
        product.minStock,
        product.active ? "Activo" : "Archivado",
        money(product.stock * product.purchasePrice),
      ];
    }

    cursor = batch[batch.length - 1].id;
    if (batch.length < BATCH_SIZE) return;
  }
}

async function* movementRows() {
  let cursor: number | undefined;
  for (;;) {
    const batch = await prisma.stockMovement.findMany({
      include: movementInclude,
      orderBy: [{ id: "desc" }],
      take: BATCH_SIZE,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (batch.length === 0) return;

    for (const movement of batch) {
      yield [
        movement.createdAt.toISOString(),
        movement.product.name,
        movement.product.sku,
        movement.type,
        movement.quantity,
        movement.previousStock,
        movement.newStock,
        movement.reason ?? "",
        movement.user?.name ?? "",
        movement.sale?.code ?? "",
      ];
    }

    cursor = batch[batch.length - 1].id;
    if (batch.length < BATCH_SIZE) return;
  }
}

export async function GET(request: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const params = new URL(request.url).searchParams;
    const type = params.get("type") ?? "ventas";

    let header: string[];
    let rows: AsyncGenerator<(string | number)[], void, unknown>;
    let filename: string;

    if (type === "ventas") {
      const range = parseDateRange(
        params.get("from") ?? undefined,
        params.get("to") ?? undefined,
      );
      if (range.error) throw new AppError(range.error, 400);

      header = [
        "Codigo",
        "Fecha",
        "Estado",
        "Metodo de pago",
        "Vendedor",
        "Unidades",
        "Subtotal",
        "Descuento",
        "Impuesto",
        "Total",
        "Costo",
        "Margen estimado",
        "Motivo anulacion",
      ];
      rows = saleRows(range.from, range.to);
      filename = `ventas_${dateKey(range.from)}_${dateKey(range.to)}.csv`;
    } else if (type === "productos") {
      header = [
        "SKU",
        "Codigo de barras",
        "Producto",
        "Categoria",
        "Precio compra",
        "Precio venta",
        "Stock",
        "Stock minimo",
        "Estado",
        "Valor inventario (costo)",
      ];
      rows = productRows();
      filename = `productos_${dateKey(new Date())}.csv`;
    } else if (type === "movimientos") {
      header = [
        "Fecha",
        "Producto",
        "SKU",
        "Tipo",
        "Cantidad",
        "Stock anterior",
        "Stock nuevo",
        "Motivo",
        "Usuario",
        "Venta",
      ];
      rows = movementRows();
      filename = `movimientos_${dateKey(new Date())}.csv`;
    } else {
      throw new AppError("Tipo de exportación no válido.", 400);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of encodeCsv(header, rows)) {
            controller.enqueue(encoder.encode(chunk));
          }
          controller.close();
        } catch (streamError) {
          console.error("[API] Exportación CSV interrumpida", streamError);
          controller.error(streamError);
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
