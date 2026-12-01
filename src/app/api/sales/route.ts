import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { AppError, handleApiError, jsonOk, requireUser } from "@/lib/api";
import { parseDateRange } from "@/lib/dates";
import { pageMeta, parsePagination } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { saleInclude, serializeSale } from "@/lib/serializers";
import type { PaginatedDTO, SaleDTO, SaleSummaryDTO } from "@/lib/types";
import { saleSchema } from "@/lib/validators";
import { createSale } from "@/lib/sales-service";

export async function GET(request: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const params = new URL(request.url).searchParams;
    const range = parseDateRange(
      params.get("from") ?? undefined,
      params.get("to") ?? undefined,
    );

    if (range.error) throw new AppError(range.error, 400);

    const status = params.get("status");
    const payment = params.get("payment");
    const q = params.get("q")?.trim() ?? "";
    const pagination = parsePagination(params, { defaultPageSize: 50 });

    const where: Prisma.SaleWhereInput = {
      createdAt: { gte: range.from, lte: range.to },
      ...(status === "COMPLETADA" || status === "ANULADA" ? { status } : {}),
      ...(payment === "EFECTIVO" ||
      payment === "TRANSFERENCIA" ||
      payment === "TARJETA"
        ? { paymentMethod: payment }
        : {}),
      ...(q
        ? {
            OR: [
              { code: { contains: q } },
              { user: { name: { contains: q } } },
            ],
          }
        : {}),
    };

    const [total, sales] = await Promise.all([
      prisma.sale.count({ where }),
      prisma.sale.findMany({
        where,
        include: saleInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: pagination.skip,
        take: pagination.pageSize,
      }),
    ]);

    const items = sales.map((sale) => serializeSale(sale, "ADMIN"));

    if (!pagination.paginated) return jsonOk(items);

    // Resumen del periodo completo (sin filtros de búsqueda ni de estado) para
    // que los indicadores no cambien al pasar de página.
    const periodWhere: Prisma.SaleWhereInput = {
      createdAt: { gte: range.from, lte: range.to },
    };

    const [grouped, units] = await Promise.all([
      prisma.sale.groupBy({
        by: ["status"],
        where: periodWhere,
        _count: { _all: true },
        _sum: { total: true },
      }),
      prisma.saleItem.aggregate({
        where: { sale: { ...periodWhere, status: "COMPLETADA" } },
        _sum: { quantity: true },
      }),
    ]);

    const completed = grouped.find((row) => row.status === "COMPLETADA");
    const cancelled = grouped.find((row) => row.status === "ANULADA");

    const summary: SaleSummaryDTO = {
      total: grouped.reduce((sum, row) => sum + row._count._all, 0),
      completed: completed?._count._all ?? 0,
      cancelled: cancelled?._count._all ?? 0,
      revenue: completed?._sum.total ?? 0,
      cancelledTotal: cancelled?._sum.total ?? 0,
      units: units._sum.quantity ?? 0,
    };

    const payload: PaginatedDTO<SaleDTO, SaleSummaryDTO> = {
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
    const user = await requireUser();
    const body = await request.json();
    const input = saleSchema.parse(body);

    const sale = await createSale(input, user.id);
    return jsonOk(serializeSale(sale, user.role), 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export const dynamic = "force-dynamic";
