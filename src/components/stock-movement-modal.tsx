"use client";

import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal } from "lucide-react";
import clsx from "clsx";
import {
  Button,
  ErrorBanner,
  Input,
  Label,
  Modal,
  Textarea,
} from "@/components/ui";
import { useToast } from "@/components/toast";
import { detailedErrorMessage, postJson } from "@/lib/client";
import type { MovementType } from "@/lib/constants";
import type { MovementDTO, ProductDTO } from "@/lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
  product: ProductDTO | null;
  initialType?: MovementType;
  initialQuantity?: number;
  onSaved: () => void;
};

const typeOptions: {
  value: MovementType;
  label: string;
  icon: React.ReactNode;
  description: string;
}[] = [
  {
    value: "ENTRADA",
    label: "Entrada",
    icon: <ArrowDownLeft className="h-4 w-4" />,
    description: "Compra o reposición",
  },
  {
    value: "SALIDA",
    label: "Salida",
    icon: <ArrowUpRight className="h-4 w-4" />,
    description: "Retiro o merma",
  },
  {
    value: "AJUSTE",
    label: "Ajuste",
    icon: <SlidersHorizontal className="h-4 w-4" />,
    description: "Fijar stock real",
  },
];

export function StockMovementModal({
  open,
  onClose,
  product,
  initialType = "ENTRADA",
  initialQuantity = 1,
  onSaved,
}: Props) {
  const { success } = useToast();
  const [type, setType] = useState<MovementType>(initialType);
  const [quantity, setQuantity] = useState("1");
  const [newStock, setNewStock] = useState("0");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !product) return;
    setType(initialType);
    setQuantity(String(initialQuantity));
    setNewStock(String(product.stock));
    setReason(
      initialType === "ENTRADA"
        ? "Reposición de stock"
        : initialType === "SALIDA"
          ? "Salida manual de stock"
          : "",
    );
    setError(null);
  }, [open, product, initialType, initialQuantity]);

  if (!product) return null;

  const qty = Number(quantity || 0);
  const targetStock = Number(newStock || 0);
  const previewStock =
    type === "ENTRADA"
      ? product.stock + qty
      : type === "SALIDA"
        ? product.stock - qty
        : targetStock;

  const invalid =
    type === "AJUSTE"
      ? !Number.isInteger(targetStock) || targetStock < 0
      : !Number.isInteger(qty) || qty <= 0 || (type === "SALIDA" && qty > product.stock);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (invalid) {
      setError(
        type === "SALIDA"
          ? "La cantidad no puede superar el stock disponible."
          : "Ingresa una cantidad válida.",
      );
      return;
    }

    if (type === "AJUSTE" && reason.trim().length < 3) {
      setError("Indica el motivo del ajuste.");
      return;
    }

    setSaving(true);

    try {
      const body =
        type === "AJUSTE"
          ? { type, productId: product.id, newStock: targetStock, reason }
          : { type, productId: product.id, quantity: qty, reason };

      await postJson<MovementDTO>("/api/movements", body);
      success(
        `Movimiento registrado. Nuevo stock de "${product.name}": ${previewStock}.`,
      );
      onSaved();
      onClose();
    } catch (requestError) {
      setError(detailedErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Movimiento de stock"
      description={`${product.name} · ${product.sku}`}
      size="md"
      footer={
        <>
          <Button variant="outline" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="movement-form" loading={saving}>
            Registrar movimiento
          </Button>
        </>
      }
    >
      <form id="movement-form" onSubmit={submit} className="space-y-4">
        {error ? <ErrorBanner message={error} /> : null}

        <div className="grid grid-cols-3 gap-2">
          {typeOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setType(option.value);
                setReason(
                  option.value === "ENTRADA"
                    ? "Reposición de stock"
                    : option.value === "SALIDA"
                      ? "Salida manual de stock"
                      : "",
                );
                if (option.value === "AJUSTE") setNewStock(String(product.stock));
              }}
              className={clsx(
                "rounded-md border p-3 text-left transition-colors",
                type === option.value
                  ? "border-teal-700 bg-teal-50 ring-2 ring-teal-700/10"
                  : "border-slate-200 bg-white hover:border-slate-300",
              )}
            >
              <span
                className={clsx(
                  "flex items-center gap-1.5 text-xs font-bold",
                  type === option.value ? "text-teal-800" : "text-slate-700",
                )}
              >
                {option.icon}
                {option.label}
              </span>
              <span className="mt-1 block text-[10px] text-slate-500">
                {option.description}
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-md bg-slate-50 p-4 text-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Actual
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900">{product.stock}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Movimiento
            </p>
            <p
              className={clsx(
                "mt-1 text-lg font-bold",
                type === "ENTRADA"
                  ? "text-emerald-600"
                  : type === "SALIDA"
                    ? "text-rose-600"
                    : "text-teal-700",
              )}
            >
              {type === "ENTRADA" ? "+" : type === "SALIDA" ? "-" : "="}
              {type === "AJUSTE" ? targetStock : qty}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Resultante
            </p>
            <p
              className={clsx(
                "mt-1 text-lg font-bold",
                previewStock < 0 ? "text-rose-600" : "text-slate-900",
              )}
            >
              {previewStock}
            </p>
          </div>
        </div>

        {type === "AJUSTE" ? (
          <div>
            <Label htmlFor="newStock">Stock real contado *</Label>
            <Input
              id="newStock"
              type="number"
              min="0"
              step="1"
              value={newStock}
              onChange={(event) => setNewStock(event.target.value)}
              required
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Se registrará la diferencia como un ajuste auditable.
            </p>
          </div>
        ) : (
          <div>
            <Label htmlFor="quantity">Cantidad *</Label>
            <Input
              id="quantity"
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              required
            />
            {type === "SALIDA" ? (
              <p className="mt-1 text-[11px] text-slate-400">
                Disponible: {product.stock} unidades.
              </p>
            ) : null}
          </div>
        )}

        <div>
          <Label htmlFor="reason" hint={type === "AJUSTE" ? "obligatorio" : "opcional"}>
            Motivo
          </Label>
          <Textarea
            id="reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={
              type === "ENTRADA"
                ? "Ej. Compra a proveedor, factura #123"
                : type === "SALIDA"
                  ? "Ej. Producto dañado"
                  : "Ej. Conteo físico mensual"
            }
            maxLength={200}
            required={type === "AJUSTE"}
          />
        </div>
      </form>
    </Modal>
  );
}
