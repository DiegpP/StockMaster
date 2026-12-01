import { NextRequest } from "next/server";
import { AppError, handleApiError, jsonOk, requireUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { saleInclude, serializeSale } from "@/lib/serializers";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    await requireUser(["ADMIN"]);
    const { id } = await context.params;
    const saleId = Number(id);

    if (!Number.isInteger(saleId) || saleId <= 0) {
      throw new AppError("Identificador de venta inválido.", 400);
    }

    const sale = await prisma.sale.findUnique({
      where: { id: saleId },
      include: saleInclude,
    });

    if (!sale) {
      throw new AppError("La venta no existe.", 404);
    }

    return jsonOk(serializeSale(sale, "ADMIN"));
  } catch (error) {
    return handleApiError(error);
  }
}
