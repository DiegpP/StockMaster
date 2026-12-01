"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  Boxes,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  TriangleAlert,
} from "lucide-react";
import clsx from "clsx";
import { useUser } from "@/components/app-shell";
import { ProductFormModal } from "@/components/product-form-modal";
import { StockMovementModal } from "@/components/stock-movement-modal";
import { useToast } from "@/components/toast";
import { Pagination } from "@/components/pagination";
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  StatCard,
} from "@/components/ui";
import { useApiData } from "@/hooks/use-api-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useVirtualRows } from "@/hooks/use-virtual-rows";
import {
  deleteJson,
  detailedErrorMessage,
  patchJson,
} from "@/lib/client";
import { formatMoney, formatNumber } from "@/lib/money";
import type { MovementType } from "@/lib/constants";
import type {
  CategoryDTO,
  PaginatedDTO,
  ProductDTO,
  ProductSummaryDTO,
} from "@/lib/types";

export default function ProductsPage() {
  const user = useUser();
  const { success, error: toastError } = useToast();
  const isAdmin = user.role === "ADMIN";

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const debouncedSearch = useDebouncedValue(search, 300);

  // Filtros y paginación se resuelven en la API: la tabla solo recibe su página.
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (isAdmin && showArchived) query.set("includeInactive", "1");
  if (debouncedSearch.trim()) query.set("q", debouncedSearch.trim());
  if (categoryFilter) query.set("categoryId", categoryFilter);
  if (lowOnly) query.set("lowStock", "1");

  const { data, loading, error, reload } = useApiData<
    PaginatedDTO<ProductDTO, ProductSummaryDTO>
  >(`/api/products?${query.toString()}`);
  const { data: categories, reload: reloadCategories } =
    useApiData<CategoryDTO[]>("/api/categories");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductDTO | null>(null);
  const [movementOpen, setMovementOpen] = useState(false);
  const [movementProduct, setMovementProduct] = useState<ProductDTO | null>(null);
  const [movementType, setMovementType] = useState<MovementType>("ENTRADA");
  const [archiveTarget, setArchiveTarget] = useState<ProductDTO | null>(null);
  const [archiving, setArchiving] = useState(false);

  const rows = data?.items ?? [];
  const meta = data?.meta;
  const summary = data?.summary;
  const virtual = useVirtualRows(rows.length, 61);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryFilter, lowOnly, showArchived, pageSize]);

  useEffect(() => {
    if (meta && page > meta.pageCount) setPage(meta.pageCount);
  }, [meta, page]);

  const activeCount = summary?.active ?? 0;
  const archivedCount = summary?.archived ?? 0;
  const lowStockCount = summary?.lowStock ?? 0;
  const inventoryValue = summary?.inventoryValue ?? 0;
  const totalUnits = summary?.units ?? 0;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (product: ProductDTO) => {
    setEditing(product);
    setFormOpen(true);
  };

  const openMovement = (product: ProductDTO, type: MovementType = "ENTRADA") => {
    setMovementProduct(product);
    setMovementType(type);
    setMovementOpen(true);
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await deleteJson(`/api/products/${archiveTarget.id}`);
      success(`Producto "${archiveTarget.name}" archivado.`);
      setArchiveTarget(null);
      await reload();
    } catch (requestError) {
      toastError(detailedErrorMessage(requestError));
    } finally {
      setArchiving(false);
    }
  };

  const handleRestore = async (product: ProductDTO) => {
    try {
      await patchJson(`/api/products/${product.id}`, { active: true });
      success(`Producto "${product.name}" reactivado.`);
      await reload();
    } catch (requestError) {
      toastError(detailedErrorMessage(requestError));
    }
  };

  if (loading && !data) return <LoadingBlock label="Cargando inventario..." />;
  if (error && !data) return <ErrorBanner message={error} />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Inventario"
        title="Productos"
        subtitle={
          isAdmin
            ? "Administra el catálogo, precios y niveles de stock."
            : "Consulta disponibilidad, precios de venta y alertas de stock."
        }
        actions={
          isAdmin ? (
            <>
              <Link href="/pos">
                <Button variant="outline">
                  <ShoppingCart className="h-4 w-4" />
                  Ir al POS
                </Button>
              </Link>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Nuevo producto
              </Button>
            </>
          ) : (
            <Badge tone="slate">Modo consulta</Badge>
          )
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Productos activos"
          value={formatNumber(activeCount)}
          hint={`${formatNumber(activeCount + archivedCount)} en total`}
          icon={<Package className="h-5 w-5" />}
          tone="indigo"
        />
        <StatCard
          label="Unidades disponibles"
          value={formatNumber(totalUnits)}
          hint="Suma de stock de productos activos"
          icon={<Boxes className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="Bajo stock"
          value={formatNumber(lowStockCount)}
          hint={lowStockCount > 0 ? "Requieren reposición" : "Todo en orden"}
          icon={<TriangleAlert className="h-5 w-5" />}
          tone={lowStockCount > 0 ? "amber" : "emerald"}
        />
        {isAdmin ? (
          <StatCard
            label="Valor del inventario"
            value={formatMoney(inventoryValue)}
            hint="Valorizado a precio de compra"
            icon={<PackagePlus className="h-5 w-5" />}
            tone="emerald"
          />
        ) : (
          <StatCard
            label="Categorías"
            value={formatNumber(categories?.length ?? 0)}
            hint="Catálogo disponible"
            icon={<Package className="h-5 w-5" />}
            tone="emerald"
          />
        )}
      </div>

      <div className="card mb-5 p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre, SKU o código de barras..."
              className="pl-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="w-auto min-w-[150px]"
            >
              <option value="">Todas las categorías</option>
              {(categories ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>

            <button
              type="button"
              onClick={() => setLowOnly((current) => !current)}
              className={clsx(
                "inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors",
                lowOnly
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              <TriangleAlert className="h-3.5 w-3.5" />
              Bajo stock
            </button>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => setShowArchived((current) => !current)}
                className={clsx(
                  "inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors",
                  showArchived
                    ? "border-slate-400 bg-slate-100 text-slate-800"
                    : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                <Archive className="h-3.5 w-3.5" />
                Archivados
              </button>
            ) : null}
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-400" aria-live="polite">
          {loading
            ? "Actualizando…"
            : `${formatNumber(meta?.total ?? 0)} producto(s) en el filtro`}
          {lowOnly ? " · filtro de stock bajo activo" : ""}
        </p>
      </div>

      <div className="card overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={<Package className="h-6 w-6" />}
            title="No hay productos que coincidan"
            description="Ajusta la búsqueda o los filtros para ver más resultados."
            action={
              isAdmin ? (
                <Button size="sm" onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  Crear producto
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div
            ref={virtual.scrollRef}
            className="overflow-x-auto"
            style={virtual.maxHeight ? { maxHeight: virtual.maxHeight } : undefined}
          >
            <table className="w-full min-w-[720px]">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr>
                  <th className="table-head">Producto</th>
                  <th className="table-head hidden xl:table-cell">Categoría</th>
                  <th className="table-head text-right">Precio venta</th>
                  {isAdmin ? (
                    <th className="table-head hidden text-right xl:table-cell">Costo</th>
                  ) : null}
                  <th className="table-head text-center">Stock</th>
                  <th className="table-head hidden text-center sm:table-cell">Mínimo</th>
                  <th className="table-head">Estado</th>
                  {isAdmin ? <th className="table-head text-right">Acciones</th> : null}
                </tr>
              </thead>
              <tbody>
                {virtual.paddingTop > 0 ? (
                  <tr aria-hidden="true">
                    <td
                      colSpan={isAdmin ? 8 : 7}
                      style={{ height: virtual.paddingTop, padding: 0, border: 0 }}
                    />
                  </tr>
                ) : null}
                {rows.slice(virtual.start, virtual.end).map((product) => (
                  <tr
                    key={product.id}
                    className={clsx(
                      "transition hover:bg-slate-50/70",
                      !product.active && "opacity-60",
                    )}
                  >
                    <td className="table-cell">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                          <Package className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{product.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {product.sku}
                            {product.barcode ? ` · ${product.barcode}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell hidden xl:table-cell">
                      <Badge tone="slate">{product.categoryName}</Badge>
                    </td>
                    <td className="table-cell text-right font-semibold text-slate-900">
                      {formatMoney(product.salePrice)}
                    </td>
                    {isAdmin ? (
                      <td className="table-cell hidden text-right text-slate-500 xl:table-cell">
                        {formatMoney(product.purchasePrice ?? 0)}
                      </td>
                    ) : null}
                    <td className="table-cell text-center">
                      <span
                        className={clsx(
                          "inline-flex min-w-[42px] justify-center rounded-lg px-2 py-1 text-xs font-bold",
                          product.stock === 0
                            ? "bg-rose-50 text-rose-700"
                            : product.lowStock
                              ? "bg-amber-50 text-amber-800"
                              : "bg-emerald-50 text-emerald-700",
                        )}
                      >
                        {product.stock}
                      </span>
                    </td>
                    <td className="table-cell hidden text-center text-xs text-slate-500 sm:table-cell">
                      {product.minStock}
                    </td>
                    <td className="table-cell">
                      {product.active ? (
                        product.lowStock ? (
                          <Badge tone="amber">Stock bajo</Badge>
                        ) : (
                          <Badge tone="emerald">Activo</Badge>
                        )
                      ) : (
                        <Badge tone="slate">Archivado</Badge>
                      )}
                    </td>
                    {isAdmin ? (
                      <td className="table-cell">
                        <div className="flex justify-end gap-1">
                          {product.active ? (
                            <button
                              type="button"
                              onClick={() => openMovement(product)}
                              className="rounded-md p-2 text-slate-400 transition-colors hover:bg-teal-50 hover:text-teal-700"
                              title="Movimiento de stock"
                              aria-label={`Registrar movimiento de ${product.name}`}
                            >
                              <ArrowLeftRight className="h-4 w-4" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openEdit(product)}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                            title="Editar producto"
                            aria-label={`Editar ${product.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {product.active ? (
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(product)}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              title="Archivar producto"
                              aria-label={`Archivar ${product.name}`}
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRestore(product)}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600"
                              title="Reactivar producto"
                              aria-label={`Reactivar ${product.name}`}
                            >
                              <ArchiveRestore className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
                {virtual.paddingBottom > 0 ? (
                  <tr aria-hidden="true">
                    <td
                      colSpan={isAdmin ? 8 : 7}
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

      {isAdmin ? (
        <>
          <ProductFormModal
            open={formOpen}
            onClose={() => setFormOpen(false)}
            product={editing}
            categories={categories ?? []}
            onSaved={reload}
            onCategoriesChanged={reloadCategories}
          />

          <StockMovementModal
            open={movementOpen}
            onClose={() => setMovementOpen(false)}
            product={movementProduct}
            initialType={movementType}
            onSaved={reload}
          />

          <Modal
            open={Boolean(archiveTarget)}
            onClose={() => setArchiveTarget(null)}
            title="Archivar producto"
            size="sm"
            footer={
              <>
                <Button variant="outline" onClick={() => setArchiveTarget(null)}>
                  Cancelar
                </Button>
                <Button variant="danger" loading={archiving} onClick={handleArchive}>
                  <Archive className="h-4 w-4" />
                  Archivar
                </Button>
              </>
            }
          >
            <p className="text-sm leading-relaxed text-slate-600">
              El producto <strong>{archiveTarget?.name}</strong> dejará de aparecer en el
              punto de venta. Su historial de ventas y movimientos se conservará y podrás
              reactivarlo cuando quieras.
            </p>
          </Modal>
        </>
      ) : null}
    </div>
  );
}
