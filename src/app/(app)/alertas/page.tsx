"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  Boxes,
  Package,
  PackagePlus,
  Search,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { useUser } from "@/components/app-shell";
import { StockMovementModal } from "@/components/stock-movement-modal";
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingBlock,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { useApiData } from "@/hooks/use-api-data";
import { formatMoney, formatNumber } from "@/lib/money";
import type { ProductDTO } from "@/lib/types";

export default function AlertsPage() {
  const user = useUser();
  const isAdmin = user.role === "ADMIN";
  const { data: products, loading, error, reload } =
    useApiData<ProductDTO[]>("/api/products?lowStock=1");

  const [search, setSearch] = useState("");
  const [movementProduct, setMovementProduct] = useState<ProductDTO | null>(null);
  const [movementQuantity, setMovementQuantity] = useState(1);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    if (!query) return products ?? [];
    return (products ?? []).filter(
      (product) =>
        product.name.toLocaleLowerCase("es").includes(query) ||
        product.sku.toLocaleLowerCase("es").includes(query) ||
        product.categoryName.toLocaleLowerCase("es").includes(query),
    );
  }, [products, search]);

  const list = products ?? [];
  const outOfStock = list.filter((product) => product.stock === 0).length;
  const unitsNeeded = list.reduce(
    (sum, product) => sum + Math.max(product.minStock - product.stock, 1),
    0,
  );
  const restockCost = list.reduce(
    (sum, product) =>
      sum +
      Math.max(product.minStock - product.stock, 1) * (product.purchasePrice ?? 0),
    0,
  );

  if (loading && !products) return <LoadingBlock label="Revisando niveles de stock..." />;
  if (error && !products) return <ErrorBanner message={error} />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Inventario"
        title="Alertas de stock bajo"
        subtitle="Productos en su stock mínimo o por debajo. Repón a tiempo para no perder ventas."
        actions={
          isAdmin ? (
            <Badge tone={list.length > 0 ? "amber" : "emerald"}>
              {list.length > 0 ? (
                <>
                  <TriangleAlert className="h-3 w-3" />
                  {list.length} alerta(s)
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3 w-3" />
                  Sin alertas
                </>
              )}
            </Badge>
          ) : undefined
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Productos en alerta"
          value={formatNumber(list.length)}
          hint="Stock igual o menor al mínimo"
          icon={<TriangleAlert className="h-5 w-5" />}
          tone={list.length > 0 ? "amber" : "emerald"}
        />
        <StatCard
          label="Sin existencias"
          value={formatNumber(outOfStock)}
          hint="No disponibles para vender"
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={outOfStock > 0 ? "rose" : "emerald"}
        />
        <StatCard
          label="Unidades sugeridas"
          value={formatNumber(unitsNeeded)}
          hint="Para volver al nivel mínimo"
          icon={<Boxes className="h-5 w-5" />}
          tone="sky"
        />
        {isAdmin ? (
          <StatCard
            label="Costo estimado de reposición"
            value={formatMoney(restockCost)}
            hint="Valorizado a precio de compra"
            icon={<PackagePlus className="h-5 w-5" />}
            tone="indigo"
          />
        ) : (
          <StatCard
            label="Estado general"
            value={list.length === 0 ? "Óptimo" : "Atención"}
            hint="Niveles de inventario"
            icon={<ShieldCheck className="h-5 w-5" />}
            tone={list.length === 0 ? "emerald" : "amber"}
          />
        )}
      </div>

      <div className="card mb-5 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar producto, SKU o categoría..."
            className="pl-10"
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-7 w-7" />}
            title={list.length === 0 ? "Todo el inventario está saludable" : "Sin resultados"}
            description={
              list.length === 0
                ? "Ningún producto está en su stock mínimo. Sigue así."
                : "Prueba con otro término de búsqueda."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px]">
              <thead>
                <tr>
                  <th className="table-head">Producto</th>
                  <th className="table-head hidden lg:table-cell">Categoría</th>
                  <th className="table-head text-center">Stock</th>
                  <th className="table-head text-center">Mínimo</th>
                  <th className="table-head text-center">Faltante</th>
                  <th className="table-head text-center">Sugerido</th>
                  {isAdmin ? (
                    <th className="table-head hidden text-right xl:table-cell">
                      Costo estimado
                    </th>
                  ) : null}
                  {isAdmin ? <th className="table-head text-right">Acción</th> : null}
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const suggested = Math.max(product.minStock - product.stock, 1);
                  return (
                    <tr key={product.id} className="transition hover:bg-slate-50/70">
                      <td className="table-cell">
                        <div className="flex items-center gap-3">
                          <div
                            className={
                              product.stock === 0
                                ? "flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                                : "flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600"
                            }
                          >
                            <Package className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{product.name}</p>
                            <p className="text-[11px] text-slate-500">{product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-cell hidden lg:table-cell">
                        <Badge tone="slate">{product.categoryName}</Badge>
                      </td>
                      <td className="table-cell text-center">
                        <Badge tone={product.stock === 0 ? "rose" : "amber"}>
                          {product.stock}
                        </Badge>
                      </td>
                      <td className="table-cell text-center text-xs text-slate-500">
                        {product.minStock}
                      </td>
                      <td className="table-cell text-center text-xs font-semibold text-rose-600">
                        {Math.max(product.minStock - product.stock, 0)}
                      </td>
                      <td className="table-cell text-center text-xs font-semibold text-slate-700">
                        {suggested} uds
                      </td>
                      {isAdmin ? (
                        <td className="table-cell hidden text-right text-slate-600 xl:table-cell">
                          {formatMoney(suggested * (product.purchasePrice ?? 0))}
                        </td>
                      ) : null}
                      {isAdmin ? (
                        <td className="table-cell text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setMovementProduct(product);
                              setMovementQuantity(suggested);
                            }}
                          >
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                            Reponer
                          </Button>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isAdmin ? (
        <StockMovementModal
          open={Boolean(movementProduct)}
          onClose={() => setMovementProduct(null)}
          product={movementProduct}
          initialType="ENTRADA"
          initialQuantity={movementQuantity}
          onSaved={reload}
        />
      ) : null}
    </div>
  );
}
