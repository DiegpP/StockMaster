import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { AppError, handleApiError, jsonOk, requireUser } from "@/lib/api";
import { toCents } from "@/lib/money";
import { pageMeta, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { serializeProduct } from "@/lib/serializers";
import type {
  PaginatedDTO,
  ProductDTO,
  ProductSummaryDTO,
} from "@/lib/types";
import { productCreateSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const params = new URL(request.url).searchParams;

    const q = params.get("q")?.trim() ?? "";
    const categoryId = Number(params.get("categoryId"));
    const lowStock = params.get("lowStock") === "1";
    const includeInactive = user.role === "ADMIN" && params.get("includeInactive") === "1";
    const pagination = parsePagination(params, { defaultPageSize: 25 });

    // Los filtros se resuelven en la base de datos: la página solo recibe las
    // filas que va a mostrar.
    const where: Prisma.ProductWhereInput = {
      ...(includeInactive ? {} : { active: true }),
      ...(Number.isInteger(categoryId) && categoryId > 0 ? { categoryId } : {}),
      ...(lowStock ? { stock: { lte: prisma.product.fields.minStock } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { sku: { contains: q } },
              { barcode: { contains: q } },
            ],
          }
        : {}),
    };

    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: { category: true },
        orderBy: { name: "asc" },
        ...(pagination.paginated
          ? { skip: pagination.skip, take: pagination.pageSize }
          : {}),
      }),
    ]);

    const items = products.map((product) => serializeProduct(product, user.role));

    // Sin `page`/`pageSize` se mantiene el contrato histórico (array completo),
    // que usan el POS, las alertas y el dashboard.
    if (!pagination.paginated) return jsonOk(items);

    const [activeCount, archivedCount, lowStockCount, stockRows] = await Promise.all([
      prisma.product.count({ where: { active: true } }),
      prisma.product.count({ where: { active: false } }),
      prisma.product.count({
        where: { active: true, stock: { lte: prisma.product.fields.minStock } },
      }),
      prisma.product.findMany({
        where: { active: true },
        select: { stock: true, purchasePrice: true },
      }),
    ]);

    const summary: ProductSummaryDTO = {
      active: activeCount,
      archived: archivedCount,
      lowStock: lowStockCount,
      units: stockRows.reduce((sum, row) => sum + row.stock, 0),
      ...(user.role === "ADMIN"
        ? {
            inventoryValue: stockRows.reduce(
              (sum, row) => sum + row.stock * row.purchasePrice,
              0,
            ),
          }
        : {}),
    };

    const payload: PaginatedDTO<ProductDTO, ProductSummaryDTO> = {
      items,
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
    const input = productCreateSchema.parse(body);

    const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category) {
      throw new AppError("La categoría seleccionada no existe.", 400);
    }

    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          sku: input.sku,
          barcode: input.barcode ?? null,
          name: input.name,
          categoryId: input.categoryId,
          purchasePrice: toCents(input.purchasePrice),
          salePrice: toCents(input.salePrice),
          stock: input.stock,
          minStock: input.minStock,
        },
        include: { category: true },
      });

      if (created.stock > 0) {
        await tx.stockMovement.create({
          data: {
            productId: created.id,
            type: "ENTRADA",
            quantity: created.stock,
            previousStock: 0,
            newStock: created.stock,
            reason: "Stock inicial del producto",
            userId: user.id,
          },
        });
      }

      return created;
    });

    return jsonOk(serializeProduct(product, user.role), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
