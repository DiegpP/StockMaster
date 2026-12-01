"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  CircleDollarSign,
  Package,
  ReceiptText,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useUser } from "@/components/app-shell";
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { useApiData } from "@/hooks/use-api-data";
import { formatMoney, formatNumber } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import type { DashboardDTO } from "@/lib/types";

export default function DashboardPage() {
  const user = useUser();
  const { data, loading, error } = useApiData<DashboardDTO>("/api/dashboard");

  const todayLabel = new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  const greeting =
    new Date().getHours() < 12
      ? "Buenos días"
      : new Date().getHours() < 19
        ? "Buenas tardes"
        : "Buenas noches";

  if (loading && !data) return <LoadingBlock label="Cargando tu dashboard..." />;
  if (error && !data) return <ErrorBanner message={error} />;
  if (!data) return null;

  const isAdmin = user.role === "ADMIN";
  const maxRevenue = Math.max(...data.daily.map((point) => point.revenue), 1);
  const chartPoints = data.daily;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow={todayLabel}
        title={`${greeting}, ${user.name.split(" ")[0]}`}
        subtitle={
          isAdmin
            ? "Este es el pulso de tu negocio hoy."
            : "Tu jornada de ventas y el estado del inventario."
        }
        actions={
          <>
            <Link href="/pos">
              <Button>
                <ShoppingCart className="h-4 w-4" />
                Nueva venta
              </Button>
            </Link>
            {isAdmin ? (
              <Link href="/reportes">
                <Button variant="outline">
                  <BarChart3 className="h-4 w-4" />
                  Ver reportes
                </Button>
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Ventas de hoy"
          value={formatMoney(data.stats.todayRevenue)}
          hint={`${formatNumber(data.stats.todaySales)} transacciones completadas`}
          icon={<Wallet className="h-5 w-5" />}
          tone="indigo"
        />
        <StatCard
          label="Ventas del mes"
          value={formatMoney(data.stats.monthRevenue)}
          hint={`${formatNumber(data.stats.monthSales)} ventas · ticket ${formatMoney(data.stats.avgTicket)}`}
          icon={<TrendingUp className="h-5 w-5" />}
          tone="emerald"
        />
        {isAdmin ? (
          <StatCard
            label="Margen estimado del mes"
            value={formatMoney(data.stats.monthMargin ?? 0)}
            hint="Ingresos sin impuesto menos costo"
            icon={<CircleDollarSign className="h-5 w-5" />}
            tone="sky"
          />
        ) : (
          <StatCard
            label="Unidades en inventario"
            value={formatNumber(data.stats.inventoryUnits)}
            hint={`${formatNumber(data.stats.productCount)} productos activos`}
            icon={<Boxes className="h-5 w-5" />}
            tone="sky"
          />
        )}
        <StatCard
          label="Alertas de stock"
          value={formatNumber(data.stats.lowStockCount)}
          hint={
            data.stats.lowStockCount > 0
              ? "Productos en o bajo el mínimo"
              : "Todo el inventario está saludable"
          }
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={data.stats.lowStockCount > 0 ? "rose" : "emerald"}
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Ingresos de los últimos 14 días</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isAdmin ? "Ventas completadas, incluido impuesto." : "Tus ventas completadas."}
              </p>
            </div>
            <Badge tone="emerald">
              <TrendingUp className="h-3 w-3" />
              {formatMoney(chartPoints.reduce((sum, point) => sum + point.revenue, 0))}
            </Badge>
          </div>

          {chartPoints.every((point) => point.revenue === 0) ? (
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" />}
              title="Aún no hay ventas en este periodo"
              description="Cuando registres ventas verás aquí la evolución diaria."
              action={
                <Link href="/pos">
                  <Button size="sm">Abrir punto de venta</Button>
                </Link>
              }
            />
          ) : (
            <div>
              <div className="flex h-52 items-end gap-1.5 sm:gap-2">
                {chartPoints.map((point) => {
                  const height = Math.max((point.revenue / maxRevenue) * 100, point.revenue > 0 ? 4 : 1);
                  return (
                    <div
                      key={point.date}
                      className="group relative flex h-full flex-1 flex-col justify-end"
                      title={`${point.label}: ${formatMoney(point.revenue)} · ${point.sales} ventas`}
                    >
                      <div
                        className="w-full rounded-t-md bg-teal-600 transition-colors group-hover:bg-teal-700"
                        style={{ height: `${height}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex gap-1.5 text-center text-[9px] font-medium text-slate-400 sm:gap-2">
                {chartPoints.map((point, index) => (
                  <span key={point.date} className="flex-1 truncate">
                    {index % 2 === 0 ? point.label : ""}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="card flex flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
            <div>
              <h2 className="font-bold text-slate-900">Stock bajo</h2>
              <p className="mt-0.5 text-xs text-slate-500">Requieren reposición</p>
            </div>
            <Link
              href="/alertas"
              className="text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              Ver todas
            </Link>
          </div>

          {data.lowStock.length === 0 ? (
            <EmptyState
              icon={<Boxes className="h-6 w-6" />}
              title="Inventario saludable"
              description="Ningún producto está en su stock mínimo."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.lowStock.slice(0, 5).map((product) => (
                <div key={product.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <Package className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-slate-800">
                      {product.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {product.sku} · mínimo {product.minStock}
                    </p>
                  </div>
                  <Badge tone={product.stock === 0 ? "rose" : "amber"}>
                    {product.stock} uds
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-bold text-slate-900">Ventas recientes</h2>
              <p className="text-xs text-slate-500">Últimos movimientos de caja</p>
            </div>
            {isAdmin ? (
              <Link
                href="/ventas"
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                Historial <ArrowRight className="h-3 w-3" />
              </Link>
            ) : null}
          </div>

          {data.recentSales.length === 0 ? (
            <EmptyState
              icon={<ReceiptText className="h-6 w-6" />}
              title="Sin ventas todavía"
              description="Abre el POS para registrar tu primera venta."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-head">Venta</th>
                    <th className="table-head">Fecha</th>
                    <th className="table-head">Vendedor</th>
                    <th className="table-head text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentSales.map((sale) => (
                    <tr key={sale.id} className="transition hover:bg-slate-50/70">
                      <td className="table-cell font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          {sale.code}
                          {sale.status === "ANULADA" ? (
                            <Badge tone="rose">Anulada</Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="table-cell whitespace-nowrap text-xs text-slate-500">
                        {formatDateTime(sale.createdAt)}
                      </td>
                      <td className="table-cell text-xs">{sale.userName}</td>
                      <td className="table-cell text-right font-semibold text-slate-900">
                        {formatMoney(sale.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-bold text-slate-900">Más vendidos del mes</h2>
              <p className="text-xs text-slate-500">Por unidades vendidas</p>
            </div>
            {isAdmin && data.stats.inventoryValue !== undefined ? (
              <Badge tone="slate">
                Inventario: {formatMoney(data.stats.inventoryValue)}
              </Badge>
            ) : null}
          </div>

          {data.topProducts.length === 0 ? (
            <EmptyState
              icon={<Package className="h-6 w-6" />}
              title="Sin productos vendidos"
              description="Aún no hay ventas este mes."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {data.topProducts.map((product, index) => (
                <div key={product.productId} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-slate-800">
                      {product.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {product.sku} · {formatNumber(product.quantity)} uds
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] font-semibold text-slate-900">
                      {formatMoney(product.revenue)}
                    </p>
                    {isAdmin && product.margin !== undefined ? (
                      <p className="text-[10px] text-emerald-600">
                        margen {formatMoney(product.margin)}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
