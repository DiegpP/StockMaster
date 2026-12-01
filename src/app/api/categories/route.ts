import { NextRequest } from "next/server";
import { AppError, handleApiError, jsonOk, requireUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validators";

export async function GET() {
  try {
    await requireUser();
    const categories = await prisma.category.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { products: { where: { active: true } } } } },
    });

    return jsonOk(
      categories.map((category) => ({
        id: category.id,
        name: category.name,
        productCount: category._count.products,
      })),
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const body = await request.json();
    const { name } = categorySchema.parse(body);

    const exists = await prisma.category.findUnique({ where: { name } });
    if (exists) {
      throw new AppError("Ya existe una categoría con ese nombre.", 409);
    }

    const category = await prisma.category.create({ data: { name } });
    return jsonOk({ id: category.id, name: category.name, productCount: 0 }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
