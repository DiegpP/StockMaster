<p align="center">
  <img src="public/stockmaster-logo.png" alt="StockMaster" width="280" />
</p>

# StockMaster POS

Sistema web completo de **gestión de inventarios y punto de venta** (POS / facturación básica), listo para ejecutarse en local. Incluye control de stock auditable, alertas de bajo inventario, ventas con descuento atómico, anulación con reintegro, reportes y exportación CSV.

> Los archivos originales del directorio (`codig.md`, `inventario.js`, `index.html`, etc.) se conservaron sin cambios. La aplicación vive en `src/`, `prisma/` y los archivos de configuración de la raíz.

---

## 1. Características

### Inventario
- CRUD de productos: SKU, código de barras, nombre, categoría, costo, precio de venta, stock y stock mínimo.
- Archivado lógico de productos para conservar el historial.
- Movimientos auditables: **entradas**, **salidas** y **ajustes** con stock anterior/nuevo, motivo, usuario, fecha y venta asociada.
- Alertas de productos en o por debajo del stock mínimo, con faltante y costo estimado de reposición.
- Búsqueda por nombre, SKU o código de barras y filtros por categoría/stock bajo.

### Punto de venta
- Carrito rápido con búsqueda y filtros por categoría.
- Cálculo automático de subtotal, descuento, IVA (0 %, 5 % o 19 %) y total.
- Métodos de pago: efectivo, transferencia y tarjeta.
- Cálculo de cambio para pagos en efectivo.
- **Descuento atómico del inventario** al confirmar: si no hay stock, la venta se rechaza completa.
- Comprobante de venta con detalle de ítems.
- Pantalla de altura fija con scroll independiente del catálogo y del ticket; totales y botón de cobro siempre visibles.
- Búsqueda con debounce, catálogo en lotes de 50 y atajos: `/` enfoca el buscador, `Enter` agrega una coincidencia exacta de SKU/código de barras y `Esc` limpia la búsqueda.
- En móvil, pestañas **Catálogo / Ticket** y panel de cobro compacto para no perder el contexto de la venta.

### Ventas y reportes
- Historial de ventas con filtros por fecha, estado, pago y vendedor.
- Detalle de cada venta y anulación con reintegro automático de stock.
- Métricas diarias/mensuales: ingresos, ticket promedio, unidades, impuestos, margen estimado y productos más vendidos.
- Distribución por método de pago y resumen de anulaciones.
- Exportación CSV de ventas, productos y movimientos.

### Roles
| Rol | Permisos |
|---|---|
| **Administrador** | Todo: costos, inventario, movimientos, ventas, anulaciones, reportes y exportaciones. |
| **Vendedor** | Punto de venta y consulta de productos/stock. No ve costos ni reportes, y no puede ajustar inventario. |

La API también valida los roles: no es solo una restricción visual.

---

## 2. Stack

- **Next.js 15** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS 3**
- **Prisma 6** + **SQLite** en local (PostgreSQL/Supabase para producción)
- Autenticación con cookie `httpOnly` firmada con HMAC-SHA256 y contraseñas con `scrypt`
- Validación con **Zod**
- Pruebas con **Vitest** + smoke tests de API

---

## 3. Requisitos

- Node.js **20 o superior** (probado con 20.15.1)
- npm 10+
- Para desarrollo local no requiere servicios externos (SQLite). Para desplegar en la nube se necesita PostgreSQL, por ejemplo [Supabase](https://supabase.com).

---

## 4. Instalación y arranque

```bash
# 1. Dependencias (también ejecuta prisma generate)
npm install

# 2. Crear/actualizar la base SQLite
npm run db:push

# 3. Cargar datos de demostración
npm run db:seed

# 4. Arrancar en desarrollo
npm run dev
```

Abre **http://localhost:3000**.

También puedes aplicar la migración incluida en lugar de `db:push`:

```bash
npx prisma migrate deploy
npm run db:seed
```

### Credenciales de demostración

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@stockflow.app` | `admin123` |
| Vendedor | `vendedor@stockflow.app` | `vendedor123` |
| Vendedor 2 | `laura@stockflow.app` | `vendedor123` |

La base se crea en `prisma/dev.db` y el seed incluye 15 productos, 25 ventas de ejemplo (una anulada), movimientos y alertas de stock.

### Producción local

```bash
npm run build
npm start
```

Antes de usar fuera de desarrollo:
1. Cambia `AUTH_SECRET` en `.env` por un valor largo y aleatorio.
2. Considera migrar a PostgreSQL si habrá varios usuarios simultáneos.
3. Sirve la aplicación detrás de HTTPS (la cookie se marca `secure` en producción).

### Publicación en la nube (Git + Vercel + Supabase)

El proyecto está en un repositorio Git y `.gitignore` excluye `.env`, `node_modules`, `.next` y las bases SQLite.

```bash
git add .
git commit -m "StockMaster: inventario, POS y reportes"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/stockmaster.git
git push -u origin main
```

SQLite no funciona en plataformas serverless porque el disco es efímero. Ruta recomendada:

1. Crear un proyecto en **Supabase** y copiar las dos cadenas de conexión: *pooler* (puerto 6543) y *directa* (puerto 5432).
2. En `prisma/schema.prisma`, cambiar `provider = "sqlite"` por `provider = "postgresql"` y añadir `directUrl = env("DIRECT_URL")`.
3. Configurar en el entorno:
   - `DATABASE_URL` → pooler, con `?pgbouncer=true&connection_limit=1&sslmode=require`
   - `DIRECT_URL` → conexión directa, con `?sslmode=require`
   - `AUTH_SECRET` → cadena larga y aleatoria
4. Crear las tablas contra la base remota: `npx prisma migrate dev --name init_postgres` (en local) o `npx prisma migrate deploy`.
5. Cargar la demo con `npm run db:seed` o importar los datos actuales con un script.
6. En **Vercel**: importar el repositorio, definir las variables de entorno y usar como build command `prisma generate && prisma migrate deploy && next build`.

En PostgreSQL los filtros `contains` distinguen mayúsculas de minúsculas; al migrar hay que añadir `mode: "insensitive"` en las búsquedas de productos, ventas y movimientos.

---

## 5. Scripts

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo. |
| `npm run build` | Build de producción. |
| `npm start` | Sirve el build. |
| `npm run db:push` | Sincroniza el esquema con la base local sin migración. |
| `npm run db:migrate` | Crea/aplica migraciones de Prisma. |
| `npm run db:seed` | Carga los datos de demostración. |
| `npm run db:reset` | Borra, migra y vuelve a sembrar la base. |
| `npm run db:studio` | Abre Prisma Studio. |
| `npm test` | Pruebas unitarias de cálculos. |
| `npm run smoke` | Smoke test de API (servidor en ejecución). |
| `npm run test:flow` | Flujo real: venta, descuento de stock, rechazo sin stock, anulación y reintegro. Limpia la venta de prueba al finalizar. |
| `npm run verify` | `npm test` + build de producción. |

Para los smoke tests, primero arranca el servidor:

```bash
npm run dev
# en otra terminal
npm run smoke
npm run test:flow
```

`BASE_URL` permite apuntar a otro puerto:

```bash
BASE_URL=http://localhost:3001 npm run smoke
```

---

## 6. Arquitectura

```text
src/
├─ app/
│  ├─ (app)/                 # Rutas protegidas con layout y sidebar
│  │  ├─ dashboard/
│  │  ├─ productos/
│  │  ├─ alertas/
│  │  ├─ pos/
│  │  ├─ movimientos/        # Solo ADMIN (guard en servidor)
│  │  ├─ ventas/             # Solo ADMIN
│  │  └─ reportes/           # Solo ADMIN
│  ├─ api/
│  │  ├─ auth/               # login, logout, me
│  │  ├─ products/
│  │  ├─ categories/
│  │  ├─ movements/
│  │  ├─ sales/              # crear, listar, detalle, anular
│  │  ├─ dashboard/
│  │  ├─ reports/            # summary + export CSV
│  │  └─ health/
│  ├─ login/
│  └─ globals.css
├─ components/
│  ├─ app-shell.tsx          # Sidebar, roles, sesión y toasts
│  ├─ ui.tsx                 # Button, Input, Modal, Badge, etc.
│  ├─ product-form-modal.tsx
│  ├─ stock-movement-modal.tsx
│  └─ views/                 # Vistas de administración
├─ hooks/use-api-data.ts
└─ lib/
   ├─ auth.ts                # Cookie firmada y sesión
   ├─ password.ts            # scrypt
   ├─ prisma.ts
   ├─ validators.ts          # Esquemas Zod
   ├─ calculations.ts        # Totales de venta (puro, testeable)
   ├─ sales-service.ts       # Transacciones de venta/anulación
   ├─ analytics.ts           # Agregaciones de reportes
   ├─ serializers.ts         # DTOs según rol (oculta costos)
   ├─ dates.ts / money.ts
   └─ api.ts                 # Errores y helpers de rutas
public/
├─ stockmaster-logo.png      # Logo completo
└─ stockmaster-mark.png      # Icono para sidebar y login
src/images/
└─ StockMaster.png           # Imagen original del logo
prisma/
├─ schema.prisma
├─ migrations/
└─ seed.ts
scripts/
├─ smoke.mjs
└─ sale-flow.mjs
tests/
└─ calculations.test.ts
```

### Modelo de datos

- `User`: nombre, correo, hash de contraseña, rol, activo.
- `Category`: categorías únicas.
- `Product`: SKU único, código de barras opcional, precios en centavos, stock, mínimo, activo.
- `StockMovement`: tipo (`ENTRADA`/`SALIDA`/`AJUSTE`), cantidad, stock anterior/nuevo, motivo, usuario y venta.
- `Sale`: código `V-000001`, subtotal, descuento, IVA, total, pago, efectivo/cambio, estado, anulación.
- `SaleItem`: snapshot de precio y costo al momento de la venta.

### Decisiones clave

- **Importes en centavos (`Int`)**: evita errores de punto flotante.
- **Transacciones Prisma**: la venta agrupa líneas, valida stock con `updateMany({ where: { stock: { gte: cantidad } } })`, crea la venta y sus movimientos. Si algo falla, se revierte todo.
- **Precios del servidor**: el POS nunca envía precios; la API usa el precio actual del producto.
- **Anulación atómica**: cambia el estado a `ANULADA`, reintegra stock y crea movimientos de entrada ligados a la venta.
- **Archivado lógico**: los productos con historial no se borran; se marcan `active = false`.
- **Costos ocultos para vendedores**: los serializers omiten `purchasePrice` y `unitCost`; las rutas de reportes/movimientos exigen `ADMIN`.

---

## 7. API principal

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| POST | `/api/auth/login` | Público | Inicia sesión y emite cookie. |
| POST | `/api/auth/logout` | Autenticado | Cierra sesión. |
| GET | `/api/products` | Ambos | Lista/busca productos, con paginación opcional (costos solo admin). |
| POST | `/api/products` | Admin | Crea producto + movimiento de stock inicial. |
| PATCH/DELETE | `/api/products/:id` | Admin | Edita o archiva/reactiva. |
| GET/POST | `/api/categories` | Ambos/Admin | Lista o crea categorías. |
| GET/POST | `/api/movements` | Admin | Historial paginado y registro de movimientos. |
| GET | `/api/sales` | Admin | Historial paginado por fecha/estado/pago. |
| POST | `/api/sales` | Ambos | Crea venta transaccional. |
| GET | `/api/sales/:id` | Admin | Detalle. |
| POST | `/api/sales/:id/cancel` | Admin | Anula y reintegra stock. |
| GET | `/api/dashboard` | Ambos | Métricas según rol. |
| GET | `/api/reports/summary` | Admin | Métricas del periodo. |
| GET | `/api/reports/export?type=ventas\|productos\|movimientos` | Admin | CSV con BOM UTF-8, generado en streaming. |
| GET | `/api/health` | Público | Estado y conteos básicos. |

### Paginación y filtros en servidor

`GET /api/products`, `/api/sales` y `/api/movements` aceptan `page` y `pageSize`
(1–250). Cuando se envía al menos uno de los dos, la respuesta es un sobre:

```json
{
  "items": [],
  "meta": { "total": 120, "page": 1, "pageSize": 25, "pageCount": 5 },
  "summary": {}
}
```

- **Productos**: filtros `q`, `categoryId`, `lowStock=1` e `includeInactive=1`
  (admin). El `summary` trae activos, archivados, stock bajo y unidades; el valor
  del inventario a costo solo se incluye para administradores.
- **Ventas**: `from`, `to`, `status`, `payment` y `q`. El `summary` describe el
  periodo completo (sin filtros de búsqueda ni estado) para que los indicadores no
  cambien al pasar de página.
- **Movimientos**: `type`, `productId`, `from`, `to` y `q`. El `summary` cuenta
  entradas, salidas y ajustes con los filtros aplicados.

Sin `page`/`pageSize` se conserva el contrato histórico (array completo), que usan
el POS, las alertas y los scripts.

### Rendimiento en el cliente

- **Caché compartida**: los `GET` se guardan en memoria durante 30 s y se
  revalidan en segundo plano (stale-while-revalidate). Volver a una vista visitada
  no repite la petición; cualquier mutación (`POST`/`PATCH`/`DELETE`), un `401`, el
  login y el logout vacían la caché.
- **Virtualización**: las tablas de productos, ventas y movimientos renderizan solo
  las filas visibles cuando la página tiene 100 filas o más, con `thead` fijo y
  espaciadores que conservan la altura del scroll.
- **CSV en streaming**: `/api/reports/export` lee por lotes de 500 filas con cursor
  y escribe un `ReadableStream`, sin cargar todo el reporte en memoria.
- **Límite de login**: 30 intentos por IP cada 10 minutos y 5 por correo cada 15
  minutos; al superarlo responde `429` con `Retry-After`. Los contadores viven en
  memoria del proceso (una sola instancia) y un acceso correcto los reinicia.

Ejemplo de venta:

```json
{
  "items": [{ "productId": 1, "quantity": 2 }],
  "paymentMethod": "EFECTIVO",
  "discount": 5000,
  "taxRateBp": 1900,
  "cashReceived": 500000
}
```

Los importes enviados por la API (`discount`, `cashReceived` y precios del formulario) están en **unidades monetarias**, no en centavos; el servidor los convierte.

---

## 8. Pruebas

```bash
npm test
```

Cubre cálculo de subtotal, descuentos topados, IVA, margen, redondeo y conversión de dinero.

Con el servidor levantado:

```bash
npm run smoke      # 16 verificaciones de solo lectura: auth, roles, API, CSV
npm run test:flow  # flujo de venta completo + rechazo por stock + anulación
```

El flujo de integración elimina al final la venta de prueba para no contaminar la demo.

---

## 9. Solución de problemas

- **La base no existe / tablas faltantes**: `npm run db:push` y `npm run db:seed`.
- **Quiero reiniciar la demo**: `npm run db:reset`.
- **Prisma Client desactualizado**: `npx prisma generate`.
- **Puerto 3000 ocupado**: `npm run dev -- -p 3001` y `BASE_URL=http://localhost:3001 npm run smoke`.
- **Error de sesión tras reseed**: vuelve a iniciar sesión (los IDs de usuario cambian).
- **Excel abre el CSV en una sola columna**: el archivo incluye BOM UTF-8; si tu Excel usa configuración regional distinta, importa el CSV como delimitado por comas.

---

## 10. Seguridad y auditoría de dependencias

La aplicación está pensada como **demo local** y no debe exponerse directamente a Internet sin los ajustes de la sección 4.

Al cierre del desarrollo, `npm audit --omit=dev` reporta **8 hallazgos (1 moderado y 7 altos)** en dependencias transitivas:

| Paquete | Origen | Nota |
|---|---|---|
| `postcss`, `sharp` | `next@15.5.29` | Afectan procesamiento de CSS/imágenes; la app no acepta CSS ni imágenes de usuarios. |
| `@prisma/config`, `deepmerge-ts`, `effect` | `prisma@6.16.2` | Corresponden a la CLI/configuración de Prisma, no al cliente usado en tiempo de ejecución. |
| `zod@3.25.76` | Dependencia directa | Consumo de memoria con colecciones manipuladas; los esquemas limitan tamaños y cantidades. |

No se aplicaron actualizaciones mayores automáticas porque las correcciones disponibles implican **Next 16**, **Zod 4** o cambios de versión en Prisma, con riesgo de romper la aplicación. Antes de un despliegue real:

1. Planificar la migración a Next 16 y Zod 4 en una rama aparte, ejecutando `npm test`, `npm run build`, `npm run smoke` y `npm run test:flow`.
2. Actualizar Prisma y revisar el esquema/migraciones.
3. Ejecutar `npm audit` y mantener las dependencias al día.
4. Sustituir el rate limiting en memoria del login por un almacén compartido
   (Redis/Upstash) si se despliegan varias instancias, y añadir límites de tamaño
   de request y HTTPS.

Mientras tanto, mantén la aplicación en una red local de confianza, usa contraseñas robustas y cambia `AUTH_SECRET`.

---

## 11. Alcance y siguientes pasos

Esta versión implementa facturación básica (sin DIAN/CFDI ni integración fiscal), un solo almacén y autenticación local. Para llevarla a producción se recomienda:

- PostgreSQL + migraciones gestionadas y backups.
- Rate limiting distribuido en login (el actual es en memoria, por proceso) y
  auditoría de accesos.
- Numeración fiscal y datos del cliente en la venta.
- Impresión térmica de recibos.
- Tests E2E con Playwright.
- Despliegue con HTTPS y `AUTH_SECRET` robusto.
