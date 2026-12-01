import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { AppError, handleApiError, jsonOk, requireUser } from "@/lib/api";
import { parseDateRange } from "@/lib/dates";
import { pageMeta, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { movementInclude, serializeMovement } from "@/lib/serializers";
import type {
  MovementDTO,
  MovementSummaryDTO,
  PaginatedDTO,
} from "@/lib/types";
import { movementSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const params = new URL(request.url).searchParams;

    const productId = Number(params.get("productId"));
    const type = params.get("type");
    const q = params.get("q")?.trim() ?? "";
    const hasRange = Boolean(params.get("from") || params.get("to"));
    const range = parseDateRange(params.get("from"), params.get("to"));
    const pagination = parsePagination(params, { defaultPageSize: 50 });

    if (hasRange && range.error) throw new AppError(range.error, 400);

    const where: Prisma.StockMovementWhereInput = {
      ...(Number.isInteger(productId) && productId > 0 ? { productId } : {}),
      ...(type === "ENTRADA" || type === "SALIDA" || type === "AJUSTE" ? { type } : {}),
      ...(hasRange ? { createdAt: { gte: range.from, lte: range.to } } : {}),
      ...(q
        ? {
            OR: [
              { product: { name: { contains: q } } },
              { product: { sku: { contains: q } } },
              { reason: { contains: q } },
              { user: { name: { contains: q } } },
              { sale: { code: { contains: q } } },
            ],
          }
        : {}),
    };

    if (!pagination.paginated) {
      const limit = Math.min(Math.max(Number(params.get("limit")) || 200, 1), 500);
      const movements = await prisma.stockMovement.findMany({
        where,
        include: movementInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit,
      });
      return jsonOk(movements.map(serializeMovement));
    }

    const [total, movements, grouped] = await Promise.all([
      prisma.stockMovement.count({ where }),
      prisma.stockMovement.findMany({
        where,
        include: movementInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: pagination.skip,
        take: pagination.pageSize,
      }),
      prisma.stockMovement.groupBy({
        by: ["type"],
        where,
        _count: { _all: true },
      }),
    ]);

    const countOf = (value: string) =>
      grouped.find((row) => row.type === value)?._count._all ?? 0;

    const summary: MovementSummaryDTO = {
      total: grouped.reduce((sum, row) => sum + row._count._all, 0),
      entries: countOf("ENTRADA"),
      exits: countOf("SALIDA"),
      adjustments: countOf("AJUSTE"),
    };

    const payload: PaginatedDTO<MovementDTO, MovementSummaryDTO> = {
      items: movements.map(serializeMovement),
      meta: pageMeta(total, pagination.page, pagination.pageSize),
      summary,
    };
    return jsonOk(payload);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(["ADMIN"]);
    const body = await request.json();
    const input = movementSchema.parse(body);

    const movement = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: input.productId } });
      if (!product || !product.active) {
        throw new AppError("El producto no existe o está archivado.", 404);
      }

      const previousStock = product.stock;
      let newStock = previousStock;
      let quantity = 0;

      if (input.type === "ENTRADA") {
        quantity = input.quantity;
        newStock = previousStock + quantity;
        await tx.product.update({
          where: { id: product.id },
          data: { stock: { increment: quantity } },
        });
      } else if (input.type === "SALIDA") {
        quantity = input.quantity;
        if (previousStock < quantity) {
          throw new AppError(
            `Stock insuficiente para "${product.name}". Disponible: ${previousStock}.`,
            409,
          );
        }
        newStock = previousStock - quantity;
        const updated = await tx.product.updateMany({
          where: { id: product.id, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });
        if (updated.count === 0) {
          throw new AppError(
            `Stock insuficiente para "${product.name}". Intenta nuevamente.`,
            409,
          );
        }
      } else {
        newStock = input.newStock;
        quantity = newStock - previousStock;
        if (quantity === 0) {
          throw new AppError("El nuevo stock es igual al actual; no hay cambios que registrar.", 400);
        }
        await tx.product.update({
          where: { id: product.id },
          data: { stock: newStock },
        });
      }

      return tx.stockMovement.create({
        data: {
          productId: product.id,
          type: input.type,
          quantity,
          previousStock,
          newStock,
          reason: input.reason,
          userId: user.id,
        },
        include: movementInclude,
      });
    });

    return jsonOk(serializeMovement(movement), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
