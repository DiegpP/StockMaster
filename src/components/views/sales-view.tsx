"use client";

import { useEffect, useState } from "react";
import {
  Ban,
  CalendarDays,
  Download,
  Eye,
  ReceiptText,
  Search,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useToast } from "@/components/toast";
import { Pagination } from "@/components/pagination";
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  InfoRow,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Textarea,
} from "@/components/ui";
import { useApiData } from "@/hooks/use-api-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useVirtualRows } from "@/hooks/use-virtual-rows";import { downloadFile, detailedErrorMessage, postJson } from "@/lib/client";
import {
  addDays,
  endOfMonth,
  formatDateTime,
  startOfMonth,
  toInputDate,
} from "@/lib/dates";
import { PAYMENT_LABELS } from "@/lib/constants";
import { formatMoney, formatNumber } from "@/lib/money";
import type { PaginatedDTO, SaleDTO, SaleSummaryDTO } from "@/lib/types";

function initialRange() {
  return {
    from: toInputDate(startOfMonth()),
    to: toInputDate(new Date()),
  };
}

export function SalesView() {
  const { success, error: toastError } = useToast();
  const [range, setRange] = useState(initialRange);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("TODOS");
  const [payment, setPayment] = useState("TODOS");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [selected, setSelected] = useState<SaleDTO | null>(null);
  const [cancelTarget, setCancelTarget] = useState<SaleDTO | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Rango y búsqueda diferidos: el servidor recibe una sola petición por cambio.
  const debouncedRange = useDebouncedValue(range, 300);
  const debouncedSearch = useDebouncedValue(search, 300);
  const from = debouncedRange.from || toInputDate(startOfMonth());
  const to = debouncedRange.to || toInputDate(new Date());

  const query = new URLSearchParams({
    from,
    to,
    page: String(page),
    pageSize: String(pageSize),
  });
  if (debouncedSearch.trim()) query.set("q", debouncedSearch.trim());
  if (status !== "TODOS") query.set("status", status);
  if (payment !== "TODOS") query.set("payment", payment);

  const { data, loading, error, reload } = useApiData<
    PaginatedDTO<SaleDTO, SaleSummaryDTO>
  >(`/api/sales?${query.toString()}`);

  const rows = data?.items ?? [];
  const meta = data?.meta;
  const summary = data?.summary;
  const virtual = useVirtualRows(rows.length, 57);

  const revenue = summary?.revenue ?? 0;
  const completedCount = summary?.completed ?? 0;
  const cancelledCount = summary?.cancelled ?? 0;
  const cancelledTotal = summary?.cancelledTotal ?? 0;
  const units = summary?.units ?? 0;

  useEffect(() => {
    setPage(1);
  }, [debouncedRange.from, debouncedRange.to, debouncedSearch, status, payment, pageSize]);

  useEffect(() => {
    if (meta && page > meta.pageCount) setPage(meta.pageCount);
  }, [meta, page]);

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

  const handleCancel = async () => {
    if (!cancelTarget) return;
    if (cancelReason.trim().length < 3) {
      setCancelError("Indica un motivo de al menos 3 caracteres.");
      return;
    }

    setCancelling(true);
    setCancelError(null);

    try {
      await postJson<SaleDTO>(`/api/sales/${cancelTarget.id}/cancel`, {
        reason: cancelReason,
      });
      success(`Venta ${cancelTarget.code} anulada. El stock fue reintegrado.`);
      setCancelTarget(null);
      setSelected(null);
      setCancelReason("");
      await reload();
    } catch (requestError) {
      setCancelError(detailedErrorMessage(requestError));
    } finally {
      setCancelling(false);
    }
  };

  if (loading && !data) return <LoadingBlock label="Cargando ventas..." />;
  if (error && !data) return <ErrorBanner message={error} />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Caja"
        title="Historial de ventas"
        subtitle="Consulta comprobantes, anula ventas con reintegro de stock y exporta la información."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              downloadFile(`/api/reports/export?type=ventas&from=${range.from}&to=${range.to}`)
            }
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </Button>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Ingresos del periodo"
          value={formatMoney(revenue)}
          hint={`${formatNumber(completedCount)} ventas completadas`}
          icon={<Wallet className="h-5 w-5" />}
          tone="indigo"
        />
        <StatCard
          label="Ticket promedio"
          value={formatMoney(completedCount ? Math.round(revenue / completedCount) : 0)}
          hint="Por venta completada"
          icon={<TrendingUp className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Unidades vendidas"
          value={formatNumber(units)}
          hint="Productos despachados"
          icon={<ShoppingBag className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="Ventas anuladas"
          value={formatNumber(cancelledCount)}
          hint={formatMoney(cancelledTotal)}
          icon={<Ban className="h-5 w-5" />}
          tone={cancelledCount > 0 ? "rose" : "emerald"}
        />
      </div>

      <div className="card mb-5 p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <CalendarDays className="h-3.5 w-3.5" /> Periodo
            </span>
            <Button size="sm" variant="outline" onClick={() => setPreset("today")}>
              Hoy
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPreset("week")}>
              7 días
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPreset("month")}>
              Este mes
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPreset("previous")}>
              Mes anterior
            </Button>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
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
            </div>

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por código de venta o vendedor..."
                className="pl-10"
              />
            </div>

            <div className="flex gap-2">
              <Select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="w-auto min-w-[130px]"
              >
                <option value="TODOS">Todos los estados</option>
                <option value="COMPLETADA">Completadas</option>
                <option value="ANULADA">Anuladas</option>
              </Select>
              <Select
                value={payment}
                onChange={(event) => setPayment(event.target.value)}
                className="w-auto min-w-[130px]"
              >
                <option value="TODOS">Todos los pagos</option>
                <option value="EFECTIVO">Efectivo</option>
                <option value="TRANSFERENCIA">Transferencia</option>
                <option value="TARJETA">Tarjeta</option>
              </Select>
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-400" aria-live="polite">
          {loading
            ? "Actualizando…"
            : `${formatNumber(meta?.total ?? 0)} venta(s) en el periodo`}
        </p>
      </div>

      <div className="card overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="h-6 w-6" />}
            title="No hay ventas en este periodo"
            description="Cambia el rango de fechas o registra una venta desde el POS."
          />
        ) : (
          <div
            ref={virtual.scrollRef}
            className="overflow-x-auto"
            style={virtual.maxHeight ? { maxHeight: virtual.maxHeight } : undefined}
          >
            <table className="w-full min-w-[700px]">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr>
                  <th className="table-head">Venta</th>
                  <th className="table-head">Fecha</th>
                  <th className="table-head hidden xl:table-cell">Vendedor</th>
                  <th className="table-head hidden xl:table-cell">Pago</th>
                  <th className="table-head hidden text-center xl:table-cell">Ítems</th>
                  <th className="table-head text-right">Total</th>
                  <th className="table-head">Estado</th>
                  <th className="table-head text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {virtual.paddingTop > 0 ? (
                  <tr aria-hidden="true">
                    <td colSpan={8} style={{ height: virtual.paddingTop, padding: 0, border: 0 }} />
                  </tr>
                ) : null}
                {rows.slice(virtual.start, virtual.end).map((sale) => (
                  <tr key={sale.id} className="transition hover:bg-slate-50/70">
                    <td className="table-cell font-semibold text-slate-900">{sale.code}</td>
                    <td className="table-cell whitespace-nowrap text-xs text-slate-500">
                      {formatDateTime(sale.createdAt)}
                    </td>
                    <td className="table-cell hidden text-xs xl:table-cell">
                      {sale.userName}
                    </td>
                    <td className="table-cell hidden xl:table-cell">
                      <Badge tone="slate">{PAYMENT_LABELS[sale.paymentMethod]}</Badge>
                    </td>
                    <td className="table-cell hidden text-center text-xs text-slate-500 xl:table-cell">
                      {sale.itemCount}
                    </td>
                    <td className="table-cell text-right font-semibold text-slate-900">
                      {formatMoney(sale.total)}
                    </td>
                    <td className="table-cell">
                      <Badge tone={sale.status === "COMPLETADA" ? "emerald" : "rose"}>
                        {sale.status === "COMPLETADA" ? "Completada" : "Anulada"}
                      </Badge>
                    </td>
                    <td className="table-cell">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setSelected(sale)}
                          className="rounded-md p-2 text-slate-400 transition-colors hover:bg-teal-50 hover:text-teal-700"
                          title="Ver detalle"
                          aria-label={`Ver detalle de la venta ${sale.code}`}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {sale.status === "COMPLETADA" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(sale);
                              setCancelReason("");
                              setCancelError(null);
                            }}
                            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                            title="Anular venta"
                            aria-label={`Anular la venta ${sale.code}`}
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
                {virtual.paddingBottom > 0 ? (
                  <tr aria-hidden="true">
                    <td
                      colSpan={8}
                      style={{ height: virtual.paddingBottom, padding: 0, border: 0 }}
                    />
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
        {meta && meta.total > 0 ? (
          <Pagination
            page={meta.page}
            pageCount={meta.pageCount}
            pageSize={meta.pageSize}
            total={meta.total}
            loading={loading}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        ) : null}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Venta ${selected.code}` : "Detalle de venta"}
        description={selected ? formatDateTime(selected.createdAt) : undefined}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Cerrar
            </Button>
            {selected?.status === "COMPLETADA" ? (
              <Button
                variant="danger"
                onClick={() => {
                  setCancelTarget(selected);
                  setSelected(null);
                  setCancelReason("");
                  setCancelError(null);
                }}
              >
                <Ban className="h-4 w-4" />
                Anular venta
              </Button>
            ) : null}
          </>
        }
      >
        {selected ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={selected.status === "COMPLETADA" ? "emerald" : "rose"}>
                {selected.status}
              </Badge>
              <Badge tone="slate">{PAYMENT_LABELS[selected.paymentMethod]}</Badge>
              <Badge tone="slate">{selected.userName}</Badge>
            </div>

            {selected.status === "ANULADA" ? (
              <div className="rounded-md border border-rose-200 bg-rose-50/60 px-4 py-3 text-xs text-rose-800">
                <p className="font-semibold">Venta anulada</p>
                <p className="mt-0.5">{selected.cancelReason}</p>
                {selected.cancelledAt ? (
                  <p className="mt-1 text-[11px] opacity-80">
                    {formatDateTime(selected.cancelledAt)}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="overflow-hidden rounded-md border border-slate-200">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-head">Producto</th>
                    <th className="table-head text-center">Cant.</th>
                    <th className="table-head text-right">Precio</th>
                    <th className="table-head text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.items.map((item) => (
                    <tr key={item.id}>
                      <td className="table-cell">
                        <p className="font-medium text-slate-900">{item.productName}</p>
                        <p className="text-[11px] text-slate-500">{item.sku}</p>
                      </td>
                      <td className="table-cell text-center">{item.quantity}</td>
                      <td className="table-cell text-right">{formatMoney(item.unitPrice)}</td>
                      <td className="table-cell text-right font-semibold">
                        {formatMoney(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-md bg-slate-50 px-4 py-3">
              <InfoRow label="Subtotal" value={formatMoney(selected.subtotal)} />
              <InfoRow label="Descuento" value={`-${formatMoney(selected.discount)}`} />
              <InfoRow
                label={`Impuesto (${(selected.taxRateBp / 100).toFixed(0)} %)`}
                value={formatMoney(selected.tax)}
              />
              <div className="my-2 border-t border-slate-200" />
              <InfoRow label="Total" value={formatMoney(selected.total)} strong />
              {selected.cashReceived !== null ? (
                <>
                  <InfoRow
                    label="Efectivo recibido"
                    value={formatMoney(selected.cashReceived)}
                  />
                  <InfoRow label="Cambio" value={formatMoney(selected.change ?? 0)} />
                </>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Anular venta"
        description={cancelTarget ? `${cancelTarget.code} · ${formatMoney(cancelTarget.total)}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Cancelar
            </Button>
            <Button variant="danger" loading={cancelling} onClick={handleCancel}>
              <Ban className="h-4 w-4" />
              Confirmar anulación
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {cancelError ? <ErrorBanner message={cancelError} /> : null}
          <p className="text-sm leading-relaxed text-slate-600">
            Se reintegrará automáticamente el stock de todos los productos de esta venta y
            se registrarán los movimientos de entrada correspondientes. Esta acción no se
            puede deshacer.
          </p>
          <div>
            <label htmlFor="cancelReason" className="field-label">
              Motivo de la anulación *
            </label>
            <Textarea
              id="cancelReason"
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Ej. Devolución del cliente, error de cobro..."
              maxLength={200}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
