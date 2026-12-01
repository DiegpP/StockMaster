"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  CircleDollarSign,
  Download,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import clsx from "clsx";
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  InfoRow,
  Input,
  LoadingBlock,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { useApiData } from "@/hooks/use-api-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { downloadFile } from "@/lib/client";
import { PAYMENT_LABELS, type PaymentMethod } from "@/lib/constants";
import {
  addDays,
  endOfMonth,
  startOfMonth,
  toInputDate,
} from "@/lib/dates";
import { formatMoney, formatNumber, formatPercent } from "@/lib/money";
import type { ReportSummaryDTO } from "@/lib/types";

function initialRange() {
  return {
    from: toInputDate(startOfMonth()),
    to: toInputDate(new Date()),
  };
}

export function ReportsView() {
  const [range, setRange] = useState(initialRange);
  // Evita recalcular todo el reporte en cada pulsación del input date.
  const debouncedRange = useDebouncedValue(range, 300);
  const from = debouncedRange.from || toInputDate(startOfMonth());
  const to = debouncedRange.to || toInputDate(new Date());
  const { data, loading, error } = useApiData<ReportSummaryDTO>(
    `/api/reports/summary?from=${from}&to=${to}`,
  );

  const setPreset = (preset: "today" | "week" | "month" | "previous") => {
    const now = new Date();
    if (preset === "today") {
      setRange({ from: toInputDate(now), to: toInputDate(now) });
    } else if (preset === "week") {
      setRange({ from: toInputDate(addDays(now, -6)), to: toInputDate(now) });
    } else if (preset === "month") {
      setRange({ from: toInputDate(startOfMonth(now)), to: toInputDate(now) });
    } else {
      const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      setRange({
        from: toInputDate(startOfMonth(previous)),
        to: toInputDate(endOfMonth(previous)),
      });
    }
  };

  const maxRevenue = useMemo(
    () => Math.max(...(data?.daily.map((point) => point.revenue) ?? [0]), 1),
    [data],
  );

  const marginRate =
    data && data.totals.revenue - data.totals.tax > 0
      ? (data.totals.margin / (data.totals.revenue - data.totals.tax)) * 100
      : 0;

  if (loading && !data) return <LoadingBlock label="Calculando reportes..." />;
  if (error && !data) return <ErrorBanner message={error} />;
  if (!data) return null;

  const paymentTotal = data.payments.reduce((sum, payment) => sum + payment.total, 0);
  const labelStep = Math.max(Math.ceil(data.daily.length / 12), 1);
  const compactLabels = data.daily.length > 16;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Análisis"
        title="Reportes de ventas"
        subtitle="Ingresos, margen estimado y productos más vendidos en el periodo que elijas."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              downloadFile(
                `/api/reports/export?type=ventas&from=${range.from || from}&to=${range.to || to}`,
              )
            }
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </Button>
        }
      />

      <div className="card mb-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <CalendarDays className="h-3.5 w-3.5" /> Periodo
            </span>
            <Button size="sm" variant="outline" onClick={() => setPreset("today")}>
              Hoy
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPreset("week")}>
              Últimos 7 días
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPreset("month")}>
              Este mes
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPreset("previous")}>
              Mes anterior
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={range.from}
              onChange={(event) =>
                setRange((current) => ({ ...current, from: event.target.value }))
              }
              className="w-auto"
              aria-label="Desde"
            />
            <span className="text-xs text-slate-400">a</span>
            <Input
              type="date"
              value={range.to}
              onChange={(event) =>
                setRange((current) => ({ ...current, to: event.target.value }))
              }
              className="w-auto"
              aria-label="Hasta"
            />
            <span className="min-w-[70px] text-[11px] text-slate-400" aria-live="polite">
              {loading ? "Actualizando…" : ""}
            </span>
          </div>
        </div>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Ingresos"
          value={formatMoney(data.totals.revenue)}
          hint={`${formatNumber(data.totals.sales)} ventas · ${formatNumber(data.totals.units)} uds`}
          icon={<Wallet className="h-5 w-5" />}
          tone="indigo"
        />
        <StatCard
          label="Ticket promedio"
          value={formatMoney(data.totals.avgTicket)}
          hint="Ingreso por venta"
          icon={<TrendingUp className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="Margen estimado"
          value={formatMoney(data.totals.margin)}
          hint={`${formatPercent(marginRate, 1)} sobre la base sin impuesto`}
          icon={<CircleDollarSign className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Impuestos"
          value={formatMoney(data.totals.tax)}
          hint={`Descuentos: ${formatMoney(data.totals.discount)}`}
          icon={<ReceiptText className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Evolución de ingresos</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Ventas completadas por día · {data.from} a {data.to}
              </p>
            </div>
            <Badge tone="slate">
              <BarChart3 className="h-3 w-3" />
              {formatMoney(data.totals.revenue)}
            </Badge>
          </div>

          {data.daily.every((point) => point.revenue === 0) ? (
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" />}
              title="Sin ventas en el periodo"
              description="Selecciona otro rango de fechas o registra ventas en el POS."
            />
          ) : (
            <div className="scrollbar-thin overflow-x-auto pb-1">
              <div
                className="flex h-64 items-end gap-1.5"
                style={{ minWidth: Math.max(data.daily.length * 18, 320) }}
              >
                {data.daily.map((point) => {
                  const height = Math.max(
                    (point.revenue / maxRevenue) * 100,
                    point.revenue > 0 ? 3 : 1,
                  );
                  return (
                    <div
                      key={point.date}
                      className="group flex h-full flex-1 flex-col justify-end"
                      title={`${point.label}: ${formatMoney(point.revenue)} · ${point.sales} ventas · margen ${formatMoney(point.margin ?? 0)}`}
                    >
                      <div
                        className={clsx(
                          "w-full rounded-t-md transition",
                          point.revenue > 0
                            ? "bg-teal-600 group-hover:bg-teal-700"
                            : "bg-slate-200",
                        )}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                className="mt-2 flex gap-1.5 text-[9px] font-medium text-slate-400"
                style={{ minWidth: Math.max(data.daily.length * 18, 320) }}
              >
                {data.daily.map((point, index) => (
                  <span key={point.date} className="flex-1 truncate text-center">
                    {index % labelStep === 0
                      ? compactLabels
                        ? String(Number(point.date.slice(8)))
                        : point.label
                      : ""}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Costo de productos
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatMoney(data.totals.cost)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Descuentos
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatMoney(data.totals.discount)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Unidades
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatNumber(data.totals.units)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Ventas anuladas
              </p>
              <p className="mt-1 text-sm font-bold text-rose-600">
                {formatNumber(data.totals.cancelledSales)}
              </p>
            </div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-bold text-slate-900">Métodos de pago</h2>
          <p className="mt-0.5 text-xs text-slate-500">Distribución del ingreso</p>

          {data.payments.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="h-6 w-6" />}
              title="Sin pagos"
              description="No hay ventas completadas en el periodo."
            />
          ) : (
            <div className="mt-5 space-y-4">
              {data.payments.map((payment) => {
                const percentage = paymentTotal > 0 ? (payment.total / paymentTotal) * 100 : 0;
                return (
                  <div key={payment.method}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        {PAYMENT_LABELS[payment.method as PaymentMethod] ?? payment.method}
                      </span>
                      <span className="text-slate-500">{formatMoney(payment.total)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {payment.count} venta(s) · {formatPercent(percentage, 1)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 rounded-md border border-rose-200 bg-rose-50/50 p-4">
            <p className="text-xs font-bold text-rose-800">Anulaciones</p>
            <p className="mt-1 text-2xl font-bold text-rose-700">
              {formatNumber(data.totals.cancelledSales)}
            </p>
            <p className="text-[11px] text-rose-600">
              Valor anulado: {formatMoney(data.totals.cancelledTotal)}
            </p>
          </div>

          <div className="mt-5 rounded-md bg-slate-50 p-4">
            <InfoRow label="Base sin impuesto" value={formatMoney(data.totals.revenue - data.totals.tax)} />
            <InfoRow label="Costo de ventas" value={formatMoney(data.totals.cost)} />
            <InfoRow label="Margen bruto" value={formatMoney(data.totals.margin)} strong />
          </div>
        </section>
      </div>

      <section className="card mt-5 overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-bold text-slate-900">Productos más vendidos</h2>
            <p className="text-xs text-slate-500">Ordenados por unidades despachadas</p>
          </div>
          <Badge tone="emerald">
            <TrendingUp className="h-3 w-3" />
            Top {data.topProducts.length}
          </Badge>
        </div>

        {data.topProducts.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title="Sin productos vendidos"
            description="No hay ventas completadas en el periodo seleccionado."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead>
                <tr>
                  <th className="table-head w-12 text-center">#</th>
                  <th className="table-head">Producto</th>
                  <th className="table-head text-right">Unidades</th>
                  <th className="table-head text-right">Ingreso</th>
                  <th className="table-head text-right">Margen</th>
                  <th className="table-head text-right">Participación</th>
                </tr>
              </thead>
              <tbody>
                {data.topProducts.map((product, index) => {
                  const share =
                    data.totals.units > 0 ? (product.quantity / data.totals.units) * 100 : 0;
                  return (
                    <tr key={product.productId} className="transition hover:bg-slate-50/70">
                      <td className="table-cell text-center">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">
                          {index + 1}
                        </span>
                      </td>
                      <td className="table-cell">
                        <p className="font-semibold text-slate-900">{product.name}</p>
                        <p className="text-[11px] text-slate-500">{product.sku}</p>
                      </td>
                      <td className="table-cell text-right font-semibold">
                        {formatNumber(product.quantity)}
                      </td>
                      <td className="table-cell text-right">{formatMoney(product.revenue)}</td>
                      <td className="table-cell text-right text-emerald-600">
                        {formatMoney(product.margin ?? 0)}
                      </td>
                      <td className="table-cell text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-teal-600"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                          <span className="w-10 text-[11px] text-slate-500">
                            {formatPercent(share, 1)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
