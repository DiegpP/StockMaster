/**
 * Smoke test de solo lectura contra una instancia en ejecución.
 *
 * Uso:
 *   1. npm run dev
 *   2. npm run smoke
 *
 * Variables opcionales:
 *   BASE_URL=http://localhost:3000
 */

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";

let passed = 0;
let failed = 0;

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

async function login(email, password) {
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const payload = await response.json().catch(() => null);
  return { response, payload, cookie: cookieFrom(response) };
}

async function main() {
  console.log(`\nStockFlow POS · smoke test (${BASE_URL})\n`);

  const health = await fetch(`${BASE_URL}/api/health`);
  const healthPayload = await health.json().catch(() => null);
  check("Health endpoint responde 200", health.status === 200);
  check("Base de datos conectada", healthPayload?.data?.status === "ok");

  const badLogin = await login("admin@stockMaster.app", "incorrecta");
  check("Login inválido devuelve 401", badLogin.response.status === 401);

  const admin = await login("admin@stockMaster.app", "admin123");
  check("Login de administrador", admin.response.status === 200 && admin.payload?.ok === true);
  check("Cookie de sesión emitida", admin.cookie.startsWith("stockflow_session="));

  const me = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { Cookie: admin.cookie },
  });
  const mePayload = await me.json().catch(() => null);
  check("Sesión de administrador válida", me.status === 200 && mePayload?.data?.role === "ADMIN");

  const products = await fetch(`${BASE_URL}/api/products`, {
    headers: { Cookie: admin.cookie },
  });
  const productsPayload = await products.json().catch(() => null);
  check("Productos accesibles", products.status === 200 && Array.isArray(productsPayload?.data));
  check(
    "El administrador recibe costos",
    productsPayload?.data?.length > 0 &&
      typeof productsPayload.data[0].purchasePrice === "number",
  );

  const dashboard = await fetch(`${BASE_URL}/api/dashboard`, {
    headers: { Cookie: admin.cookie },
  });
  const dashboardPayload = await dashboard.json().catch(() => null);
  check(
    "Dashboard con métricas",
    dashboard.status === 200 && typeof dashboardPayload?.data?.stats?.todayRevenue === "number",
  );

  const reports = await fetch(`${BASE_URL}/api/reports/summary`, {
    headers: { Cookie: admin.cookie },
  });
  const reportsPayload = await reports.json().catch(() => null);
  check(
    "Reportes accesibles para administrador",
    reports.status === 200 && typeof reportsPayload?.data?.totals?.revenue === "number",
  );

  const csv = await fetch(`${BASE_URL}/api/reports/export?type=ventas`, {
    headers: { Cookie: admin.cookie },
  });
  const csvText = await csv.text();
  check(
    "Exportación CSV de ventas",
    csv.status === 200 && csvText.includes("Codigo") && csvText.includes("Total"),
  );

  const seller = await login("vendedor@stockMaster.app", "vendedor123");
  check("Login de vendedor", seller.response.status === 200);

  const sellerProducts = await fetch(`${BASE_URL}/api/products`, {
    headers: { Cookie: seller.cookie },
  });
  const sellerProductsPayload = await sellerProducts.json().catch(() => null);
  check(
    "El vendedor no recibe costos",
    sellerProducts.status === 200 &&
      Array.isArray(sellerProductsPayload?.data) &&
      sellerProductsPayload.data.every((product) => product.purchasePrice === undefined),
  );

  const sellerReports = await fetch(`${BASE_URL}/api/reports/summary`, {
    headers: { Cookie: seller.cookie },
  });
  check("El vendedor no puede ver reportes (403)", sellerReports.status === 403);

  const sellerMovements = await fetch(`${BASE_URL}/api/movements`, {
    headers: { Cookie: seller.cookie },
  });
  check("El vendedor no puede ver movimientos (403)", sellerMovements.status === 403);

  const noSession = await fetch(`${BASE_URL}/api/products`);
  check("API protegida sin sesión (401)", noSession.status === 401);

  await fetch(`${BASE_URL}/api/auth/logout`, {
    method: "POST",
    headers: { Cookie: admin.cookie },
  });

  console.log(`\nResultado: ${passed} OK, ${failed} FAIL\n`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error("\nNo se pudo ejecutar el smoke test.");
  console.error(error);
  console.error("\n¿Está el servidor corriendo en", BASE_URL, "?\n");
  process.exitCode = 1;
});
