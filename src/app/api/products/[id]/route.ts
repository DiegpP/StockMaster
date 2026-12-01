import { NextRequest } from "next/server";
import { AppError, handleApiError, jsonOk, requireUser } from "@/lib/api";
import { toCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { serializeProduct } from "@/lib/serializers";
import { productUpdateSchema } from "@/lib/validators";

type RouteContext = { params: Promise<{ id: string }> };

async function parseId(context: RouteContext): Promise<number> {
  const { id } = await context.params;
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    throw new AppError("Identificador de producto inválido.", 400);
  }
  return numeric;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser();
    const id = await parseId(context);
    const product = await prisma.product.findUnique({
      where: { id },
      include: { category: true },
    });

    if (!product) {
      throw new AppError("El producto no existe.", 404);
    }

    return jsonOk(serializeProduct(product, user.role));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser(["ADMIN"]);
    const id = await parseId(context);
    const body = await request.json();
    const input = productUpdateSchema.parse(body);

    const current = await prisma.product.findUnique({ where: { id } });
    if (!current) {
      throw new AppError("El producto no existe.", 404);
    }

    if (input.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
      if (!category) {
        throw new AppError("La categoría seleccionada no existe.", 400);
      }
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.barcode !== undefined ? { barcode: input.barcode ?? null } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.purchasePrice !== undefined
          ? { purchasePrice: toCents(input.purchasePrice) }
          : {}),
        ...(input.salePrice !== undefined ? { salePrice: toCents(input.salePrice) } : {}),
        ...(input.minStock !== undefined ? { minStock: input.minStock } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
      include: { category: true },
    });

    return jsonOk(serializeProduct(product, user.role));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser(["ADMIN"]);
    const id = await parseId(context);

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new AppError("El producto no existe.", 404);
    }

    const archived = await prisma.product.update({
      where: { id },
      data: { active: false },
      include: { category: true },
    });

    return jsonOk(serializeProduct(archived, user.role));
  } catch (error) {
    return handleApiError(error);
  }
}
