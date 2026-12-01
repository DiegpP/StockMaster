import { NextRequest } from "next/server";
import { AppError, handleApiError, jsonOk, requireUser } from "@/lib/api";
import {
  dailySeries,
  paymentBreakdown,
  summarizeSales,
  topProducts,
  type StatsSale,
} from "@/lib/analytics";
import { dateKey, parseDateRange } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import type { ReportSummaryDTO } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const params = new URL(request.url).searchParams;
    const range = parseDateRange(
      params.get("from") ?? undefined,
      params.get("to") ?? undefined,
    );

    if (range.error) throw new AppError(range.error, 400);

    const sales = await prisma.sale.findMany({
      where: { createdAt: { gte: range.from, lte: range.to } },
      include: { items: { include: { product: true } } },
      orderBy: { createdAt: "asc" },
    });

    const completed = sales.filter((sale) => sale.status === "COMPLETADA");
    const cancelled = sales.filter((sale) => sale.status === "ANULADA");
    const stats = summarizeSales(completed as unknown as StatsSale[]);

    const payload: ReportSummaryDTO = {
      from: dateKey(range.from),
      to: dateKey(range.to),
      totals: {
        ...stats,
        cancelledSales: cancelled.length,
        cancelledTotal: cancelled.reduce((sum, sale) => sum + sale.total, 0),
      },
      daily: dailySeries(
        completed as unknown as StatsSale[],
        range.from,
        range.to,
        true,
      ),
      topProducts: topProducts(completed as unknown as StatsSale[], 10, true),
      payments: paymentBreakdown(completed as unknown as StatsSale[]),
    };

    return jsonOk(payload);
  } catch (error) {
    return handleApiError(error);
  }
}
