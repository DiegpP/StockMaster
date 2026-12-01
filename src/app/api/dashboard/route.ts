import { addDays, endOfDay, startOfDay, startOfMonth } from "@/lib/dates";
import { handleApiError, jsonOk, requireUser } from "@/lib/api";
import {
  dailySeries,
  summarizeSales,
  topProducts,
  type StatsSale,
} from "@/lib/analytics";
import { prisma } from "@/lib/prisma";
import { saleInclude, serializeProduct, serializeSale } from "@/lib/serializers";
import type { DashboardDTO } from "@/lib/types";

export async function GET() {
  try {
    const user = await requireUser();
    const isAdmin = user.role === "ADMIN";
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const monthStart = startOfMonth(now);
    const seriesStart = startOfDay(addDays(now, -13));
    const userFilter = isAdmin ? {} : { userId: user.id };

    const [products, todaySales, monthSales, seriesSales, recentSales] =
      await Promise.all([
        prisma.product.findMany({
          where: { active: true },
          include: { category: true },
          orderBy: { name: "asc" },
        }),
        prisma.sale.findMany({
          where: {
            status: "COMPLETADA",
            createdAt: { gte: todayStart, lte: todayEnd },
            ...userFilter,
          },
          include: saleInclude,
        }),
        prisma.sale.findMany({
          where: {
            status: "COMPLETADA",
            createdAt: { gte: monthStart, lte: todayEnd },
            ...userFilter,
          },
          include: saleInclude,
        }),
        prisma.sale.findMany({
          where: {
            status: "COMPLETADA",
            createdAt: { gte: seriesStart, lte: todayEnd },
            ...userFilter,
          },
          include: saleInclude,
        }),
        prisma.sale.findMany({
          where: { ...userFilter },
          include: saleInclude,
          orderBy: { createdAt: "desc" },
          take: 6,
        }),
      ]);

    const todaySummary = summarizeSales(todaySales as unknown as StatsSale[]);
    const monthSummary = summarizeSales(monthSales as unknown as StatsSale[]);
    const lowStock = products.filter((product) => product.stock <= product.minStock);
    const inventoryUnits = products.reduce((sum, product) => sum + product.stock, 0);
    const inventoryValue = products.reduce(
      (sum, product) => sum + product.stock * product.purchasePrice,
      0,
    );

    const payload: DashboardDTO = {
      role: user.role,
      stats: {
        todayRevenue: todaySummary.revenue,
        todaySales: todaySummary.sales,
        monthRevenue: monthSummary.revenue,
        monthSales: monthSummary.sales,
        ...(isAdmin ? { monthMargin: monthSummary.margin } : {}),
        ...(isAdmin ? { inventoryValue } : {}),
        inventoryUnits,
        productCount: products.length,
        lowStockCount: lowStock.length,
        avgTicket: monthSummary.avgTicket,
      },
      lowStock: lowStock
        .slice(0, 8)
        .map((product) => serializeProduct(product, user.role)),
      recentSales: recentSales.map((sale) => serializeSale(sale, user.role)),
      topProducts: topProducts(monthSales as unknown as StatsSale[], 6, isAdmin),
      daily: dailySeries(
        seriesSales as unknown as StatsSale[],
        seriesStart,
        todayEnd,
        isAdmin,
      ),
    };

    return jsonOk(payload);
  } catch (error) {
    return handleApiError(error);
  }
}
