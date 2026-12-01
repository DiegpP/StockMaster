"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  Package,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import clsx from "clsx";
import { Pagination } from "@/components/pagination";
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  StatCard,
} from "@/components/ui";
import { useApiData } from "@/hooks/use-api-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useVirtualRows } from "@/hooks/use-virtual-rows";
import { downloadFile } from "@/lib/client";
import { formatDateTime } from "@/lib/dates";
import { formatNumber } from "@/lib/money";
import type {
  MovementDTO,
  MovementSummaryDTO,
  PaginatedDTO,
} from "@/lib/types";

const typeTone = {
  ENTRADA: "emerald",
  SALIDA: "rose",
  AJUSTE: "sky",
} as const;

export function MovementsView() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("TODOS");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const debouncedSearch = useDebouncedValue(search, 300);
  const debouncedFrom = useDebouncedValue(from, 300);
  const debouncedTo = useDebouncedValue(to, 300);

  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (debouncedSearch.trim()) query.set("q", debouncedSearch.trim());
  if (type !== "TODOS") query.set("type", type);
  if (debouncedFrom) query.set("from", debouncedFrom);
  if (debouncedTo) query.set("to", debouncedTo);

  const { data, loading, error } = useApiData<
    PaginatedDTO<MovementDTO, MovementSummaryDTO>
  >(`/api/movements?${query.toString()}`);

  const rows = data?.items ?? [];
  const meta = data?.meta;
  const summary = data?.summary;
  const virtual = useVirtualRows(rows.length, 57);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, type, debouncedFrom, debouncedTo, pageSize]);

  useEffect(() => {
    if (meta && page > meta.pageCount) setPage(meta.pageCount);
  }, [meta, page]);

  if (loading && !data) return <LoadingBlock label="Cargando historial..." />;
  if (error && !data) return <ErrorBanner message={error} />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Auditoría"
        title="Movimientos de stock"
        subtitle="Cada entrada, salida y ajuste queda registrado con su motivo y responsable."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => downloadFile("/api/reports/export?type=movimientos")}
            >
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>
            <Link href="/productos">
              <Button>
                <Package className="h-4 w-4" />
                Ir a productos
              </Button>
            </Link>
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Movimientos"
          value={formatNumber(summary?.total ?? 0)}
          hint="Según los filtros actuales"
          icon={<ArrowLeftRight className="h-5 w-5" />}
          tone="indigo"
        />
        <StatCard
          label="Entradas"
          value={formatNumber(summary?.entries ?? 0)}
          hint="Compras, reposiciones y reintegros"
          icon={<ArrowDownLeft className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Salidas"
          value={formatNumber(summary?.exits ?? 0)}
          hint="Ventas y retiros"
          icon={<ArrowUpRight className="h-5 w-5" />}
          tone="rose"
        />
        <StatCard
          label="Ajustes"
          value={formatNumber(summary?.adjustments ?? 0)}
          hint="Correcciones de inventario"
          icon={<SlidersHorizontal className="h-5 w-5" />}
          tone="sky"
        />
      </div>

      <div className="card mb-5 p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar producto, SKU, motivo, usuario o venta..."
              className="pl-10"
              aria-label="Buscar movimientos"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="w-auto min-w-[140px]"
              aria-label="Tipo de movimiento"
            >
              <option value="TODOS">Todos los tipos</option>
              <option value="ENTRADA">Entradas</option>
              <option value="SALIDA">Salidas</option>
              <option value="AJUSTE">Ajustes</option>
            </Select>
            <Input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="w-auto"
              aria-label="Desde"
            />
            <span className="text-xs text-slate-400">a</span>
            <Input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="w-auto"
              aria-label="Hasta"
            />
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-400" aria-live="polite">
          {loading
            ? "Actualizando…"
            : `${formatNumber(meta?.total ?? 0)} movimiento(s) en el filtro`}
        </p>
      </div>

      <div className="card overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={<ArrowLeftRight className="h-6 w-6" />}
            title="No hay movimientos"
            description="Prueba con otros filtros o registra un movimiento desde el inventario."
          />
        ) : (
          <div
            ref={virtual.scrollRef}
            className="overflow-x-auto"
            style={virtual.maxHeight ? { maxHeight: virtual.maxHeight } : undefined}
          >
            <table className="w-full min-w-[980px]">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr>
                  <th className="table-head">Fecha</th>
                  <th className="table-head">Producto</th>
                  <th className="table-head">Tipo</th>
                  <th className="table-head text-right">Cantidad</th>
                  <th className="table-head text-center">Stock</th>
                  <th className="table-head">Motivo</th>
                  <th className="table-head">Responsable</th>
                  <th className="table-head">Venta</th>
                </tr>
              </thead>
              <tbody>
                {virtual.paddingTop > 0 ? (
                  <tr aria-hidden="true">
                    <td colSpan={8} style={{ height: virtual.paddingTop, padding: 0, border: 0 }} />
                  </tr>
                ) : null}
                {rows.slice(virtual.start, virtual.end).map((movement) => {
                  const signed =
                    movement.type === "SALIDA" ? -movement.quantity : movement.quantity;
                  return (
                    <tr key={movement.id} className="transition hover:bg-slate-50/70">
                      <td className="table-cell whitespace-nowrap text-xs text-slate-500">
                        {formatDateTime(movement.createdAt)}
                      </td>
                      <td className="table-cell">
                        <p className="font-semibold text-slate-900">{movement.productName}</p>
                        <p className="text-[11px] text-slate-500">{movement.sku}</p>
                      </td>
                      <td className="table-cell">
                        <Badge tone={typeTone[movement.type]}>{movement.type}</Badge>
                      </td>
                      <td
                        className={clsx(
                          "table-cell text-right font-bold",
                          signed > 0
                            ? "text-emerald-600"
                            : signed < 0
                              ? "text-rose-600"
                              : "text-slate-500",
                        )}
                      >
                        {signed > 0 ? "+" : ""}
                        {signed}
                      </td>
                      <td className="table-cell text-center text-xs text-slate-500">
                        {movement.previousStock}
                        <span className="mx-1 text-slate-300">→</span>
                        <span className="font-semibold text-slate-800">
                          {movement.newStock}
                        </span>
                      </td>
                      <td className="table-cell max-w-[260px]">
                        <p className="truncate text-xs text-slate-600">
                          {movement.reason ?? "Sin motivo"}
                        </p>
                      </td>
                      <td className="table-cell text-xs text-slate-500">
                        {movement.userName ?? "Sistema"}
                      </td>
                      <td className="table-cell text-xs">
                        {movement.saleCode ? (
                          <span className="font-medium text-teal-700">
                            {movement.saleCode}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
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
    </div>
  );
}
