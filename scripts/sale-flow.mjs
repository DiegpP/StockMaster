/**
 * Prueba de integración del flujo de venta:
 * login -> crear venta -> verificar descuento de stock -> anular ->
 * verificar reintegro -> limpiar la venta de prueba.
 *
 * Requiere el servidor en ejecución y una base sembrada:
 *   1. npm run dev
 *   2. npm run test:flow
 */

import { PrismaClient } from "@prisma/client";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const prisma = new PrismaClient();

let passed = 0;
let failed = 0;
let saleId = null;
let cancelled = false;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  OK   ${name}`);
  } else {
    failed += 1;
    console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function cookieFrom(response) {
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie")].filter(Boolean);
  return cookies[0]?.split(";")[0] ?? "";
}

async function jsonRequest(path, { method = "GET", cookie = "", body } = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => null);
  return { response, payload };
}

async function main() {
  console.log(`\nStockFlow POS · flujo de venta (${BASE_URL})\n`);

  const login = await jsonRequest("/api/auth/login", {
    method: "POST",
    body: { email: "admin@stockMaster.app", password: "admin123" },
  });
  const cookie = cookieFrom(login.response);
  check("Login de administrador", login.response.status === 200 && cookie.length > 0);

  const productsResult = await jsonRequest("/api/products", { cookie });
  const products = productsResult.payload?.data ?? [];
  const product = products.find((item) => item.active && item.stock >= 5);

  check("Hay un producto con stock suficiente", Boolean(product));
  if (!product) return;

  const initialStock = product.stock;

  const saleResult = await jsonRequest("/api/sales", {
    method: "POST",
    cookie,
    body: {
      items: [{ productId: product.id, quantity: 2 }],
      paymentMethod: "TARJETA",
      discount: 0,
      taxRateBp: 1900,
    },
  });

  const sale = saleResult.payload?.data;
  saleId = sale?.id ?? null;
  check("Venta creada", saleResult.response.status === 201 && Boolean(sale));
  check("Código de venta generado", typeof sale?.code === "string" && sale.code.startsWith("V-"));
  check("Total calculado", typeof sale?.total === "number" && sale.total > 0);

  if (!sale) return;

  const afterSale = await jsonRequest("/api/products", { cookie });
  const afterSaleProduct = (afterSale.payload?.data ?? []).find(
    (item) => item.id === product.id,
  );
  check(
    "Stock descontado atómicamente",
    afterSaleProduct?.stock === initialStock - 2,
    `esperado ${initialStock - 2}, recibido ${afterSaleProduct?.stock}`,
  );

  const overSell = await jsonRequest("/api/sales", {
    method: "POST",
    cookie,
    body: {
      items: [
        {
          productId: product.id,
          quantity: Math.min(initialStock + 10, 10_000),
        },
      ],
      paymentMethod: "EFECTIVO",
      discount: 0,
      taxRateBp: 1900,
    },
  });
  check("No se permite vender sin stock (409)", overSell.response.status === 409);

  const afterOverSell = await jsonRequest("/api/products", { cookie });
  const afterOverSellProduct = (afterOverSell.payload?.data ?? []).find(
    (item) => item.id === product.id,
  );
  check(
    "El intento fallido no altera el stock",
    afterOverSellProduct?.stock === initialStock - 2,
  );

  const cancel = await jsonRequest(`/api/sales/${sale.id}/cancel`, {
    method: "POST",
    cookie,
    body: { reason: "Prueba automática de integración" },
  });
  cancelled = cancel.response.status === 200;
  check("Venta anulada", cancelled);
  check("Estado ANULADA", cancel.payload?.data?.status === "ANULADA");

  const afterCancel = await jsonRequest("/api/products", { cookie });
  const afterCancelProduct = (afterCancel.payload?.data ?? []).find(
    (item) => item.id === product.id,
  );
  check(
    "Stock reintegrado tras la anulación",
    afterCancelProduct?.stock === initialStock,
    `esperado ${initialStock}, recibido ${afterCancelProduct?.stock}`,
  );

  const doubleCancel = await jsonRequest(`/api/sales/${sale.id}/cancel`, {
    method: "POST",
    cookie,
    body: { reason: "Intento duplicado" },
  });
  check("No se puede anular dos veces (409)", doubleCancel.response.status === 409);
}

async function cleanup() {
  if (!saleId || !cancelled) return;
  try {
    await prisma.stockMovement.deleteMany({ where: { saleId } });
    await prisma.sale.delete({ where: { id: saleId } });
    console.log("\nDatos de la venta de prueba eliminados.");
  } catch (error) {
    console.warn("\nNo se pudo limpiar la venta de prueba:", error.message);
  }
}

main()
  .catch((error) => {
    console.error("\nError en el flujo de venta:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup();
    await prisma.$disconnect();
    console.log(`\nResultado: ${passed} OK, ${failed} FAIL\n`);
    if (failed > 0) process.exitCode = 1;
  });
