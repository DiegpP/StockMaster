"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import {
  Button,
  ErrorBanner,
  Input,
  Label,
  Modal,
  Select,
} from "@/components/ui";
import { useToast } from "@/components/toast";
import {
  detailedErrorMessage,
  patchJson,
  postJson,
} from "@/lib/client";
import { formatMoney, fromCents } from "@/lib/money";
import type { CategoryDTO, ProductDTO } from "@/lib/types";

type FormState = {
  sku: string;
  barcode: string;
  name: string;
  categoryId: string;
  purchasePrice: string;
  salePrice: string;
  stock: string;
  minStock: string;
  active: boolean;
};

const emptyForm: FormState = {
  sku: "",
  barcode: "",
  name: "",
  categoryId: "",
  purchasePrice: "",
  salePrice: "",
  stock: "0",
  minStock: "0",
  active: true,
};

export function ProductFormModal({
  open,
  onClose,
  product,
  categories,
  onSaved,
  onCategoriesChanged,
}: {
  open: boolean;
  onClose: () => void;
  product: ProductDTO | null;
  categories: CategoryDTO[];
  onSaved: () => void;
  onCategoriesChanged: () => void;
}) {
  const { success } = useToast();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (product) {
      setForm({
        sku: product.sku,
        barcode: product.barcode ?? "",
        name: product.name,
        categoryId: String(product.categoryId),
        purchasePrice: String(fromCents(product.purchasePrice ?? 0)),
        salePrice: String(fromCents(product.salePrice)),
        stock: String(product.stock),
        minStock: String(product.minStock),
        active: product.active,
      });
    } else {
      setForm({
        ...emptyForm,
        categoryId: categories[0] ? String(categories[0].id) : "",
      });
    }

    setError(null);
    setShowNewCategory(false);
    setNewCategory("");
  }, [open, product, categories]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const createCategory = async () => {
    if (newCategory.trim().length < 2) {
      setError("Escribe un nombre de categoría de al menos 2 caracteres.");
      return;
    }

    setCreatingCategory(true);
    setError(null);

    try {
      const category = await postJson<CategoryDTO>("/api/categories", {
        name: newCategory,
      });
      onCategoriesChanged();
      update("categoryId", String(category.id));
      setNewCategory("");
      setShowNewCategory(false);
      success(`Categoría "${category.name}" creada.`);
    } catch (requestError) {
      setError(detailedErrorMessage(requestError));
    } finally {
      setCreatingCategory(false);
    }
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!form.name.trim() || !form.sku.trim() || !form.categoryId) {
      setError("Completa SKU, nombre y categoría.");
      return;
    }

    if (form.salePrice === "" || Number(form.salePrice) < 0) {
      setError("Ingresa un precio de venta válido.");
      return;
    }

    setSaving(true);

    try {
      const body = {
        sku: form.sku,
        barcode: form.barcode,
        name: form.name,
        categoryId: Number(form.categoryId),
        purchasePrice: Number(form.purchasePrice || 0),
        salePrice: Number(form.salePrice || 0),
        minStock: Number(form.minStock || 0),
        ...(product
          ? { active: form.active }
          : { stock: Number(form.stock || 0) }),
      };

      if (product) {
        await patchJson<ProductDTO>(`/api/products/${product.id}`, body);
        success(`Producto "${form.name}" actualizado.`);
      } else {
        await postJson<ProductDTO>("/api/products", body);
        success(`Producto "${form.name}" creado.`);
      }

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
      title={product ? "Editar producto" : "Nuevo producto"}
      description={
        product
          ? "Los cambios de stock se realizan desde movimientos auditables."
          : "Registra el producto y su stock inicial."
      }
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} type="button">
            Cancelar
          </Button>
          <Button type="submit" form="product-form" loading={saving}>
            {product ? "Guardar cambios" : "Crear producto"}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="space-y-4">
        {error ? <ErrorBanner message={error} /> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="sku">SKU / código interno *</Label>
            <Input
              id="sku"
              value={form.sku}
              onChange={(event) => update("sku", event.target.value)}
              placeholder="TEC-001"
              maxLength={40}
              required
            />
          </div>
          <div>
            <Label htmlFor="barcode" hint="opcional">
              Código de barras
            </Label>
            <Input
              id="barcode"
              value={form.barcode}
              onChange={(event) => update("barcode", event.target.value)}
              placeholder="7501000000011"
              maxLength={60}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="name">Nombre del producto *</Label>
          <Input
            id="name"
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            placeholder="Ej. Teclado mecánico RGB"
            maxLength={120}
            required
          />
        </div>

        <div>
          <div className="flex items-end justify-between gap-2">
            <Label htmlFor="categoryId">Categoría *</Label>
            <button
              type="button"
              onClick={() => setShowNewCategory((current) => !current)}
              className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800"
            >
              {showNewCategory ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
              {showNewCategory ? "Cancelar" : "Nueva categoría"}
            </button>
          </div>

          {showNewCategory ? (
            <div className="flex gap-2">
              <Input
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                placeholder="Nombre de la nueva categoría"
                maxLength={60}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={createCategory}
                loading={creatingCategory}
              >
                Agregar
              </Button>
            </div>
          ) : (
            <Select
              id="categoryId"
              value={form.categoryId}
              onChange={(event) => update("categoryId", event.target.value)}
              required
            >
              <option value="">Selecciona una categoría</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="purchasePrice">Precio de compra</Label>
            <Input
              id="purchasePrice"
              type="number"
              min="0"
              step="0.01"
              value={form.purchasePrice}
              onChange={(event) => update("purchasePrice", event.target.value)}
              placeholder="120000"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              {formatMoney(Number(form.purchasePrice || 0) * 100)}
            </p>
          </div>
          <div>
            <Label htmlFor="salePrice">Precio de venta *</Label>
            <Input
              id="salePrice"
              type="number"
              min="0"
              step="0.01"
              value={form.salePrice}
              onChange={(event) => update("salePrice", event.target.value)}
              placeholder="189900"
              required
            />
            <p className="mt-1 text-[11px] text-slate-400">
              {formatMoney(Number(form.salePrice || 0) * 100)}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="stock" hint={product ? "se ajusta con movimientos" : "inicial"}>
              Stock
            </Label>
            <Input
              id="stock"
              type="number"
              min="0"
              step="1"
              value={form.stock}
              onChange={(event) => update("stock", event.target.value)}
              disabled={Boolean(product)}
            />
            {product ? (
              <p className="mt-1 text-[11px] text-slate-400">
                Stock actual: {product.stock} unidades. Usa &quot;Movimiento&quot; para cambiarlo.
              </p>
            ) : null}
          </div>
          <div>
            <Label htmlFor="minStock">Stock mínimo *</Label>
            <Input
              id="minStock"
              type="number"
              min="0"
              step="1"
              value={form.minStock}
              onChange={(event) => update("minStock", event.target.value)}
              required
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Se activará una alerta cuando el stock llegue a este valor.
            </p>
          </div>
        </div>

        {product ? (
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) => update("active", event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Producto activo (visible en el punto de venta)
          </label>
        ) : null}
      </form>
    </Modal>
  );
}
