"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Landmark,
  Package,
  ReceiptText,
  Search,
  ShoppingCart,
  X,
} from "lucide-react";
import clsx from "clsx";
import { useUser } from "@/components/app-shell";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  Label,
  LoadingBlock,
  Modal,
  Select,
} from "@/components/ui";
import { PosCartLine } from "@/components/pos/pos-cart-line";
import { PosProductCard } from "@/components/pos/pos-product-card";
import { useApiData } from "@/hooks/use-api-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { detailedErrorMessage, postJson } from "@/lib/client";
import { computeSaleTotals } from "@/lib/calculations";
import {
  PAYMENT_LABELS,
  PAYMENT_METHODS,
  TAX_RATE_OPTIONS,
  type PaymentMethod,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import { formatMoney, toCents } from "@/lib/money";
import type { ProductDTO, SaleDTO } from "@/lib/types";

type CartLine = {
  productId: number;
  quantity: number;
};

type MobileView = "catalog" | "ticket";

const PAGE_SIZE = 50;

const paymentIcons: Record<PaymentMethod, ReactNode> = {
  EFECTIVO: <Banknote className="h-3.5 w-3.5" />,
  TRANSFERENCIA: <Landmark className="h-3.5 w-3.5" />,
  TARJETA: <CreditCard className="h-3.5 w-3.5" />,
};

type Totals = ReturnType<typeof computeSaleTotals>;

function SaleTotals({ totals }: { totals: Totals }) {
  return (
    <div className="space-y-1 text-[11px]">
      <div className="flex justify-between text-slate-500">
        <span>Subtotal</span>
        <span className="font-medium text-slate-700 tabular-nums">
          {formatMoney(totals.subtotal)}
        </span>
      </div>
      <div className="flex justify-between text-slate-500">
        <span>Descuento</span>
        <span className="font-medium text-slate-700 tabular-nums">
          -{formatMoney(totals.discount)}
        </span>
      </div>
      <div className="flex justify-between text-slate-500">
        <span>Impuesto</span>
        <span className="font-medium text-slate-700 tabular-nums">
          {formatMoney(totals.tax)}
        </span>
      </div>
      <div className="flex items-center justify-between pt-1">
        <span className="text-[12px] font-semibold text-slate-900">Total</span>
        <span className="text-lg font-semibold tracking-tight text-slate-900 tabular-nums">
          {formatMoney(totals.total)}
        </span>
      </div>
    </div>
  );
}

function CheckoutFields({
  idPrefix,
  discount,
  onDiscountChange,
  taxRate,
  onTaxRateChange,
  paymentMethod,
  onPaymentMethodChange,
  cashReceived,
  onCashReceivedChange,
  change,
}: {
  idPrefix: string;
  discount: string;
  onDiscountChange: (value: string) => void;
  taxRate: string;
  onTaxRateChange: (value: string) => void;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (value: PaymentMethod) => void;
  cashReceived: string;
  onCashReceivedChange: (value: string) => void;
  change: number | null;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor={`${idPrefix}-discount`}>Descuento</Label>
          <Input
            id={`${idPrefix}-discount`}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={discount}
            onChange={(event) => onDiscountChange(event.target.value)}
            placeholder="0"
            className="h-8 px-2 text-[12px]"
          />
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-taxRate`}>Impuesto</Label>
          <Select
            id={`${idPrefix}-taxRate`}
            value={taxRate}
            onChange={(event) => onTaxRateChange(event.target.value)}
            className="h-8 px-2 py-1 text-[12px]"
          >
            {TAX_RATE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-2.5">
        <Label>Método de pago</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {PAYMENT_METHODS.map((method) => (
            <button
              key={method}
              type="button"
              onClick={() => onPaymentMethodChange(method)}
              aria-pressed={paymentMethod === method}
              className={clsx(
                "flex items-center justify-center gap-1.5 rounded-md border px-1.5 py-2 text-[10px] font-medium transition-colors",
                paymentMethod === method
                  ? "border-teal-700 bg-teal-50 text-teal-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              {paymentIcons[method]}
              {PAYMENT_LABELS[method]}
            </button>
          ))}
        </div>
      </div>

      {paymentMethod === "EFECTIVO" ? (
        <div className="mt-2.5">
          <Label htmlFor={`${idPrefix}-cashReceived`}>Efectivo recibido</Label>
          <Input
            id={`${idPrefix}-cashReceived`}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={cashReceived}
            onChange={(event) => onCashReceivedChange(event.target.value)}
            placeholder="Opcional"
            className="h-8 px-2 text-[12px]"
          />
          {change !== null ? (
            <p
              className={clsx(
                "mt-1 text-[10px] font-medium tabular-nums",
                change < 0 ? "text-rose-600" : "text-slate-500",
              )}
            >
              {change < 0
                ? `Faltan ${formatMoney(Math.abs(change))}`
                : `Cambio: ${formatMoney(change)}`}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export default function PosPage() {
  const user = useUser();
  const { success, error: toastError } = useToast();
  const { data: products, loading, error, reload } =
    useApiData<ProductDTO[]>("/api/products");

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 175);
  const [category, setCategory] = useState("Todas");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [mobileView, setMobileView] = useState<MobileView>("catalog");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState("");
  const [taxRate, setTaxRate] = useState("1900");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("EFECTIVO");
  const [cashReceived, setCashReceived] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [saleError, setSaleError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SaleDTO | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const cartRef = useRef<CartLine[]>([]);

  const productMap = useMemo(() => {
    const map = new Map<number, ProductDTO>();
    for (const product of products ?? []) map.set(product.id, product);
    return map;
  }, [products]);

  const categories = useMemo(
    () => ["Todas", ...new Set((products ?? []).map((product) => product.categoryName))],
    [products],
  );

  const filteredProducts = useMemo(() => {
    const query = debouncedSearch.trim().toLocaleLowerCase("es");
    return (products ?? []).filter((product) => {
      if (category !== "Todas" && product.categoryName !== category) return false;
      if (!query) return true;
      return (
        product.name.toLocaleLowerCase("es").includes(query) ||
        product.sku.toLocaleLowerCase("es").includes(query) ||
        (product.barcode ?? "").toLocaleLowerCase("es").includes(query)
      );
    });
  }, [products, debouncedSearch, category]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount],
  );

  const cartQuantities = useMemo(() => {
    const map = new Map<number, number>();
    for (const line of cart) map.set(line.productId, line.quantity);
    return map;
  }, [cart]);

  const cartLines = useMemo(
    () =>
      cart
        .map((line) => {
          const product = productMap.get(line.productId);
          return product ? { product, quantity: line.quantity } : null;
        })
        .filter(
          (line): line is { product: ProductDTO; quantity: number } => line !== null,
        ),
    [cart, productMap],
  );

  const cartUnits = useMemo(
    () => cart.reduce((sum, line) => sum + line.quantity, 0),
    [cart],
  );

  const totals = useMemo(
    () =>
      computeSaleTotals(
        cartLines.map((line) => ({
          unitPrice: line.product.salePrice,
          unitCost: line.product.purchasePrice ?? 0,
          quantity: line.quantity,
        })),
        toCents(Number(discount || 0)),
        Number(taxRate),
      ),
    [cartLines, discount, taxRate],
  );

  const cashCents = toCents(Number(cashReceived || 0));
  const change =
    paymentMethod === "EFECTIVO" && cashReceived !== ""
      ? cashCents - totals.total
      : null;

  const commitCart = useCallback((next: CartLine[]) => {
    cartRef.current = next;
    setCart(next);
  }, []);

  // Si el stock cambia (otra venta, recarga), ajusta el ticket para no excederlo.
  useEffect(() => {
    if (!products) return;

    setCart((current) => {
      let changed = false;
      const next = current.flatMap<CartLine>((line) => {
        const product = productMap.get(line.productId);
        if (!product || !product.active || product.stock <= 0) {
          changed = true;
          return [];
        }
        if (line.quantity > product.stock) {
          changed = true;
          return [{ ...line, quantity: product.stock }];
        }
        return [line];
      });

      if (!changed) return current;
      cartRef.current = next;
      return next;
    });
  }, [products, productMap]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [debouncedSearch, category]);

  useEffect(() => {
    if (loading || !products || receipt) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    searchRef.current?.focus();
  }, [loading, products, receipt]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || receipt) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [receipt]);

  const addToCart = useCallback(
    (product: ProductDTO) => {
      if (product.stock <= 0) {
        toastError(`"${product.name}" no tiene stock disponible.`);
        return;
      }

      const current = cartRef.current;
      const existing = current.find((line) => line.productId === product.id);
      const currentQuantity = existing?.quantity ?? 0;

      if (currentQuantity >= product.stock) {
        toastError(`No puedes agregar más de ${product.stock} unidades de "${product.name}".`);
        return;
      }

      const next = existing
        ? current.map((line) =>
            line.productId === product.id
              ? { ...line, quantity: line.quantity + 1 }
              : line,
          )
        : [...current, { productId: product.id, quantity: 1 }];

      commitCart(next);
    },
    [commitCart, toastError],
  );

  const changeQuantity = useCallback(
    (productId: number, delta: number) => {
      const product = productMap.get(productId);
      if (!product) return;

      const next = cartRef.current
        .map((line) => {
          if (line.productId !== productId) return line;
          return {
            ...line,
            quantity: Math.min(line.quantity + delta, product.stock),
          };
        })
        .filter((line) => line.quantity > 0);

      commitCart(next);
    },
    [commitCart, productMap],
  );

  const removeLine = useCallback(
    (productId: number) => {
      commitCart(cartRef.current.filter((line) => line.productId !== productId));
    },
    [commitCart],
  );

  const clearCart = useCallback(() => {
    commitCart([]);
    setDiscount("");
    setCashReceived("");
    setSaleError(null);
  }, [commitCart]);

  const addExactMatch = useCallback(() => {
    const query = search.trim().toLocaleLowerCase("es");
    if (!query) return;

    const exact = (products ?? []).find(
      (product) =>
        product.sku.toLocaleLowerCase("es") === query ||
        (product.barcode ?? "").toLocaleLowerCase("es") === query,
    );

    if (!exact) {
      toastError("No hay un SKU o código de barras que coincida exactamente.");
      return;
    }

    addToCart(exact);
    setSearch("");
  }, [addToCart, products, search, toastError]);

  const onSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addExactMatch();
    } else if (event.key === "Escape") {
      setSearch("");
    }
  };

  const confirmSale = async () => {
    setSaleError(null);

    if (cartLines.length === 0) {
      setSaleError("Agrega al menos un producto al ticket.");
      return;
    }

    if (paymentMethod === "EFECTIVO" && cashReceived !== "" && cashCents < totals.total) {
      setSaleError("El efectivo recibido es insuficiente para cubrir el total.");
      return;
    }

    setSubmitting(true);

    try {
      const sale = await postJson<SaleDTO>("/api/sales", {
        items: cartLines.map((line) => ({
          productId: line.product.id,
          quantity: line.quantity,
        })),
        paymentMethod,
        discount: Number(discount || 0),
        taxRateBp: Number(taxRate),
        ...(paymentMethod === "EFECTIVO" && cashReceived !== ""
          ? { cashReceived: Number(cashReceived) }
          : {}),
      });

      setReceipt(sale);
      clearCart();
      setPaymentMethod("EFECTIVO");
      setTaxRate("1900");
      setMobileView("catalog");
      success(`Venta ${sale.code} registrada correctamente.`);
      await reload();
    } catch (requestError) {
      setSaleError(detailedErrorMessage(requestError));
      await reload();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !products) return <LoadingBlock label="Preparando el punto de venta..." />;
  if (error && !products) return <ErrorBanner message={error} />;

  const hasMore = filteredProducts.length > visibleProducts.length;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-50">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 sm:px-4 xl:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600 sm:flex">
            <ShoppingCart className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[14px] font-semibold tracking-tight text-slate-900">
              Punto de venta
            </h1>
            <p className="truncate text-[10px] text-slate-500">Caja de {user.name}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden items-center gap-1.5 text-[11px] font-medium text-slate-500 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Caja abierta
          </div>

          <div
            className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5 xl:hidden"
            role="tablist"
            aria-label="Vista del punto de venta"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === "catalog"}
              onClick={() => setMobileView("catalog")}
              className={clsx(
                "rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
                mobileView === "catalog"
                  ? "border border-slate-200 bg-white text-slate-900"
                  : "border border-transparent text-slate-500",
              )}
            >
              Catálogo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === "ticket"}
              onClick={() => setMobileView("ticket")}
              className={clsx(
                "rounded px-2.5 py-1 text-[11px] font-medium transition-colors tabular-nums",
                mobileView === "ticket"
                  ? "border border-slate-200 bg-white text-slate-900"
                  : "border border-transparent text-slate-500",
              )}
            >
              Ticket{cartUnits > 0 ? ` · ${cartUnits}` : ""}
            </button>
          </div>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_400px]">
        <section
          className={clsx(
            "min-h-0 flex-col bg-slate-50 xl:flex",
            mobileView === "catalog" ? "flex" : "hidden",
          )}
        >
          <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                ref={searchRef}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={onSearchKeyDown}
                placeholder="Buscar por nombre, SKU o escanear código de barras..."
                className="h-9 pl-9 pr-14 text-[13px]"
                autoComplete="off"
                spellCheck={false}
                aria-label="Buscar productos"
                aria-describedby="pos-search-hint"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    searchRef.current?.focus();
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd
                  className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-slate-400 sm:block"
                  title="Enfocar búsqueda"
                >
                  /
                </kbd>
              )}
              <span id="pos-search-hint" className="sr-only">
                Presiona Enter para agregar una coincidencia exacta de SKU o código de
                barras. Presiona barra inclinada para enfocar el buscador.
              </span>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <div className="scrollbar-thin flex min-w-0 flex-1 gap-1 overflow-x-auto pb-0.5">
                {categories.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className={clsx(
                      "shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
                      category === item
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <span className="hidden shrink-0 text-[10px] text-slate-400 sm:inline">
                {filteredProducts.length} prod.
              </span>
            </div>
          </div>

          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
            {filteredProducts.length === 0 ? (
              <div className="rounded-md border border-slate-200 bg-white">
                <EmptyState
                  icon={<Package className="h-5 w-5" />}
                  title="Sin resultados"
                  description="Prueba otra búsqueda o cambia de categoría."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearch("");
                        setCategory("Todas");
                      }}
                    >
                      Limpiar filtros
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-4">
                  {visibleProducts.map((product) => (
                    <PosProductCard
                      key={product.id}
                      product={product}
                      inCart={cartQuantities.get(product.id) ?? 0}
                      onAdd={addToCart}
                    />
                  ))}
                </div>

                {hasMore ? (
                  <div className="mt-3 flex justify-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                    >
                      Mostrar {Math.min(PAGE_SIZE, filteredProducts.length - visibleProducts.length)} más
                    </Button>
                  </div>
                ) : null}

                <p className="mt-3 text-center text-[10px] text-slate-400">
                  Mostrando {visibleProducts.length} de {filteredProducts.length} productos
                </p>
              </>
            )}
          </div>

          <div className="shrink-0 border-t border-slate-200 bg-white p-2.5 xl:hidden">
            <Button
              className="w-full justify-between"
              disabled={cartLines.length === 0}
              onClick={() => setMobileView("ticket")}
            >
              <span className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" />
                {cartUnits === 0 ? "Ticket vacío" : `${cartUnits} uds en ticket`}
              </span>
              <span className="flex items-center gap-1.5 tabular-nums">
                {formatMoney(totals.total)}
                <ChevronRight className="h-4 w-4" />
              </span>
            </Button>
          </div>
        </section>

        <aside
          className={clsx(
            "min-h-0 flex-col bg-white xl:flex xl:border-l xl:border-slate-200",
            mobileView === "ticket" ? "flex" : "hidden",
          )}
        >
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200 px-3 sm:px-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileView("catalog")}
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 xl:hidden"
                aria-label="Volver al catálogo"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-[13px] font-semibold text-slate-900">Ticket</h2>
              <span className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 tabular-nums">
                {cartUnits} uds
              </span>
            </div>
            {cart.length > 0 ? (
              <button
                type="button"
                onClick={clearCart}
                className="rounded px-1.5 py-1 text-[10px] font-medium text-slate-400 transition-colors hover:bg-slate-50 hover:text-rose-600"
              >
                Vaciar
              </button>
            ) : null}
          </div>

          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {cartLines.length === 0 ? (
              <EmptyState
                icon={<ShoppingCart className="h-5 w-5" />}
                title="Ticket vacío"
                description="Selecciona productos del catálogo para comenzar."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    className="xl:hidden"
                    onClick={() => setMobileView("catalog")}
                  >
                    Ver catálogo
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {cartLines.map(({ product, quantity }) => (
                  <PosCartLine
                    key={product.id}
                    product={product}
                    quantity={quantity}
                    onChangeQuantity={changeQuantity}
                    onRemove={removeLine}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-slate-200 bg-white">
            <div className="hidden px-4 py-3 xl:block">
              {saleError ? (
                <div className="mb-2.5">
                  <ErrorBanner message={saleError} />
                </div>
              ) : null}

              <CheckoutFields
                idPrefix="desktop"
                discount={discount}
                onDiscountChange={setDiscount}
                taxRate={taxRate}
                onTaxRateChange={setTaxRate}
                paymentMethod={paymentMethod}
                onPaymentMethodChange={setPaymentMethod}
                cashReceived={cashReceived}
                onCashReceivedChange={setCashReceived}
                change={change}
              />

              <div className="mt-3 border-t border-slate-200 pt-2.5">
                <SaleTotals totals={totals} />
              </div>

              <Button
                className="mt-2.5 w-full"
                size="lg"
                loading={submitting}
                disabled={cartLines.length === 0}
                onClick={confirmSale}
              >
                <ReceiptText className="h-4 w-4" />
                {cartLines.length === 0
                  ? "Agrega productos"
                  : `Cobrar ${formatMoney(totals.total)}`}
              </Button>
            </div>

            <div className="xl:hidden">
              {saleError ? (
                <div className="px-3 pt-2.5">
                  <ErrorBanner message={saleError} />
                </div>
              ) : null}

              <details className="group border-b border-slate-200">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-[11px] font-medium text-slate-600 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-1.5">
                    <span className="text-slate-400">Cobro</span>
                    {paymentIcons[paymentMethod]}
                    {PAYMENT_LABELS[paymentMethod]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                <div className="border-t border-slate-100 px-3 pb-3 pt-2.5">
                  <CheckoutFields
                    idPrefix="mobile"
                    discount={discount}
                    onDiscountChange={setDiscount}
                    taxRate={taxRate}
                    onTaxRateChange={setTaxRate}
                    paymentMethod={paymentMethod}
                    onPaymentMethodChange={setPaymentMethod}
                    cashReceived={cashReceived}
                    onCashReceivedChange={setCashReceived}
                    change={change}
                  />
                </div>
              </details>

              <div className="px-3 py-2.5">
                <SaleTotals totals={totals} />

                <Button
                  className="mt-2.5 w-full"
                  size="lg"
                  loading={submitting}
                  disabled={cartLines.length === 0}
                  onClick={confirmSale}
                >
                  <ReceiptText className="h-4 w-4" />
                  {cartLines.length === 0
                    ? "Agrega productos"
                    : `Cobrar ${formatMoney(totals.total)}`}
                </Button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Venta registrada"
        description={receipt ? `Comprobante ${receipt.code}` : undefined}
        size="md"
        footer={
          <Button onClick={() => setReceipt(null)} className="w-full sm:w-auto">
            Nueva venta
          </Button>
        }
      >
        {receipt ? (
          <div>
            <div className="mb-4 rounded-md border border-emerald-200 bg-white px-4 py-4 text-center">
              <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" />
              <p className="mt-1.5 text-lg font-semibold text-slate-900 tabular-nums">
                {formatMoney(receipt.total)}
              </p>
              <p className="text-[11px] text-slate-500">Pago registrado correctamente</p>
            </div>

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="tabular-nums">{formatDateTime(receipt.createdAt)}</span>
              <Badge tone="slate">{PAYMENT_LABELS[receipt.paymentMethod]}</Badge>
            </div>

            <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
              {receipt.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-slate-800">
                      {item.productName}
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      {item.quantity} × {formatMoney(item.unitPrice)}
                    </p>
                  </div>
                  <p className="text-[13px] font-semibold text-slate-900 tabular-nums">
                    {formatMoney(item.lineTotal)}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-1 text-[12px]">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatMoney(receipt.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Descuento</span>
                <span className="tabular-nums">-{formatMoney(receipt.discount)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Impuesto</span>
                <span className="tabular-nums">{formatMoney(receipt.tax)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                <span>Total</span>
                <span className="tabular-nums">{formatMoney(receipt.total)}</span>
              </div>
              {receipt.cashReceived !== null ? (
                <>
                  <div className="flex justify-between text-slate-500">
                    <span>Efectivo recibido</span>
                    <span className="tabular-nums">{formatMoney(receipt.cashReceived)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Cambio</span>
                    <span className="tabular-nums">{formatMoney(receipt.change ?? 0)}</span>
                  </div>
                </>
              ) : null}
            </div>

            <p className="mt-4 text-center text-[10px] text-slate-400">
              Atendido por {receipt.userName} · Stock actualizado automáticamente
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
