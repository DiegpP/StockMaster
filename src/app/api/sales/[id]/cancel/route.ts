import { NextRequest } from "next/server";
import { AppError, handleApiError, jsonOk, requireUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { cancelSale } from "@/lib/sales-service";
import { serializeSale } from "@/lib/serializers";
import { cancelSaleSchema } from "@/lib/validators";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser(["ADMIN"]);
    const { id } = await context.params;
    const saleId = Number(id);

    if (!Number.isInteger(saleId) || saleId <= 0) {
      throw new AppError("Identificador de venta inválido.", 400);
    }

    const body = await request.json();
    const { reason } = cancelSaleSchema.parse(body);

    const sale = await cancelSale(saleId, reason, user.id);
    return jsonOk(serializeSale(sale, user.role));
  } catch (error) {
    return handleApiError(error);
  }
}
