import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [products, sales] = await Promise.all([
      prisma.product.count({ where: { active: true } }),
      prisma.sale.count(),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        status: "ok",
        database: "connected",
        products,
        sales,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("[health]", error);
    return NextResponse.json(
      { ok: false, error: "La base de datos no responde." },
      { status: 503 },
    );
  }
}
