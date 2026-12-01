"use client";

import { memo } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { formatMoney } from "@/lib/money";
import type { ProductDTO } from "@/lib/types";

type Props = {
  product: ProductDTO;
  quantity: number;
  onChangeQuantity: (productId: number, delta: number) => void;
  onRemove: (productId: number) => void;
};

export const PosCartLine = memo(function PosCartLine({
  product,
  quantity,
  onChangeQuantity,
  onRemove,
}: Props) {
  return (
    <div className="px-4 py-2.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-medium text-slate-900">{product.name}</p>
          <p className="mt-0.5 truncate text-[10px] text-slate-500">
            <span className="font-mono uppercase">{product.sku}</span>
            <span className="mx-1 text-slate-300">·</span>
            <span className="tabular-nums">{formatMoney(product.salePrice)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onRemove(product.id)}
          className="rounded p-1 text-slate-300 transition-colors hover:bg-rose-50 hover:text-rose-600"
          aria-label={`Quitar ${product.name} del ticket`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <div className="flex items-center rounded-md border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => onChangeQuantity(product.id, -1)}
            className="p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
            aria-label={`Disminuir cantidad de ${product.name}`}
          >
            <Minus className="h-3 w-3" />
          </button>
          <span
            className="min-w-7 border-x border-slate-200 px-1 text-center text-[11px] font-semibold text-slate-900 tabular-nums"
            aria-live="polite"
          >
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => onChangeQuantity(product.id, 1)}
            disabled={quantity >= product.stock}
            className="p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label={`Aumentar cantidad de ${product.name}`}
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
        <p className="text-[13px] font-semibold text-slate-900 tabular-nums">
          {formatMoney(product.salePrice * quantity)}
        </p>
      </div>
    </div>
  );
});
