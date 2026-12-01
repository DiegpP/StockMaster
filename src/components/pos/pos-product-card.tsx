"use client";

import { memo } from "react";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { formatMoney } from "@/lib/money";
import type { ProductDTO } from "@/lib/types";

type Props = {
  product: ProductDTO;
  inCart: number;
  onAdd: (product: ProductDTO) => void;
};

function StockLabel({ stock, lowStock }: { stock: number; lowStock: boolean }) {
  const soldOut = stock <= 0;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded border bg-white px-1.5 py-0.5 text-[10px] font-medium leading-4",
        soldOut
          ? "border-slate-200 text-slate-400"
          : lowStock
            ? "border-amber-200 text-amber-700"
            : "border-slate-200 text-slate-500",
      )}
    >
      <span
        className={clsx(
          "h-1 w-1 rounded-full",
          soldOut ? "bg-slate-300" : lowStock ? "bg-amber-500" : "bg-emerald-500",
        )}
      />
      {soldOut ? "Sin stock" : `${stock} uds`}
    </span>
  );
}

export const PosProductCard = memo(function PosProductCard({
  product,
  inCart,
  onAdd,
}: Props) {
  const soldOut = product.stock <= 0;

  return (
    <button
      type="button"
      onClick={() => onAdd(product)}
      disabled={soldOut}
      aria-label={
        soldOut
          ? `${product.name}, sin stock`
          : `Agregar ${product.name} al ticket`
      }
      className={clsx(
        "group relative flex min-h-[94px] flex-col justify-between gap-2 rounded-md border bg-white p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/25",
        soldOut
          ? "cursor-not-allowed border-slate-200 bg-slate-50/70"
          : "border-slate-200 hover:border-teal-700/40 hover:bg-teal-50/30",
      )}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <p
            className={clsx(
              "line-clamp-2 min-h-[34px] text-[13px] font-medium leading-snug",
              soldOut ? "text-slate-400" : "text-slate-900",
            )}
          >
            {product.name}
          </p>
          <p className="mt-1 truncate font-mono text-[10px] uppercase tracking-tight text-slate-400">
            {product.sku}
          </p>
        </div>

        {inCart > 0 ? (
          <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded bg-teal-700 px-1 text-[10px] font-semibold text-white tabular-nums">
            {inCart}
          </span>
        ) : !soldOut ? (
          <Plus className="h-3.5 w-3.5 shrink-0 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100" />
        ) : null}
      </div>

      <div className="flex items-end justify-between gap-2">
        <span
          className={clsx(
            "text-[13px] font-semibold tabular-nums tracking-tight",
            soldOut ? "text-slate-400" : "text-slate-900",
          )}
        >
          {formatMoney(product.salePrice)}
        </span>
        <StockLabel stock={product.stock} lowStock={product.lowStock} />
      </div>
    </button>
  );
});
