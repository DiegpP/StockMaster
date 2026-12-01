import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";
import { computeSaleTotals } from "../src/lib/calculations";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

const categories = ["Tecnología", "Accesorios", "Oficina", "Audio", "Almacenamiento"];

type SeedProduct = {
  sku: string;
  barcode: string;
  name: string;
  category: string;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
};

const products: SeedProduct[] = [
  { sku: "TEC-001", barcode: "7501000000011", name: "Teclado mecánico RGB", category: "Tecnología", purchasePrice: 12000000, salePrice: 18990000, stock: 28, minStock: 5 },
  { sku: "TEC-002", barcode: "7501000000028", name: "Mouse inalámbrico", category: "Tecnología", purchasePrice: 4500000, salePrice: 7990000, stock: 22, minStock: 8 },
  { sku: "TEC-003", barcode: "7501000000035", name: "Monitor 24\" Full HD", category: "Tecnología", purchasePrice: 65000000, salePrice: 94990000, stock: 14, minStock: 3 },
  { sku: "TEC-004", barcode: "7501000000042", name: "Webcam Full HD", category: "Tecnología", purchasePrice: 11000000, salePrice: 16990000, stock: 11, minStock: 4 },
  { sku: "TEC-005", barcode: "7501000000059", name: "Hub USB-C 4 puertos", category: "Tecnología", purchasePrice: 3800000, salePrice: 6990000, stock: 9, minStock: 10 },
  { sku: "AUD-001", barcode: "7501000000066", name: "Audífonos Bluetooth", category: "Audio", purchasePrice: 9500000, salePrice: 14990000, stock: 24, minStock: 6 },
  { sku: "AUD-002", barcode: "7501000000073", name: "Parlante portátil", category: "Audio", purchasePrice: 8500000, salePrice: 12990000, stock: 15, minStock: 5 },
  { sku: "ACC-001", barcode: "7501000000080", name: "Cable USB-C 2 m", category: "Accesorios", purchasePrice: 1200000, salePrice: 2990000, stock: 70, minStock: 15 },
  { sku: "ACC-002", barcode: "7501000000097", name: "Memoria USB 64 GB", category: "Accesorios", purchasePrice: 2200000, salePrice: 3990000, stock: 40, minStock: 10 },
  { sku: "ACC-003", barcode: "7501000000103", name: "Base para laptop", category: "Accesorios", purchasePrice: 5500000, salePrice: 8990000, stock: 12, minStock: 5 },
  { sku: "OFI-001", barcode: "7501000000110", name: "Silla ergonómica", category: "Oficina", purchasePrice: 42000000, salePrice: 64990000, stock: 8, minStock: 2 },
  { sku: "OFI-002", barcode: "7501000000127", name: "Escritorio plegable", category: "Oficina", purchasePrice: 38000000, salePrice: 55990000, stock: 6, minStock: 2 },
  { sku: "OFI-003", barcode: "7501000000134", name: "Cuaderno profesional", category: "Oficina", purchasePrice: 600000, salePrice: 1490000, stock: 90, minStock: 20 },
  { sku: "OFI-004", barcode: "7501000000141", name: "Lapicero x12", category: "Oficina", purchasePrice: 900000, salePrice: 2190000, stock: 18, minStock: 12 },
  { sku: "ALM-001", barcode: "7501000000158", name: "Disco SSD 1 TB", category: "Almacenamiento", purchasePrice: 21000000, salePrice: 31990000, stock: 12, minStock: 4 },
];

type SeedSale = {
  daysAgo: number;
  hour: number;
  minute: number;
  payment: "EFECTIVO" | "TRANSFERENCIA" | "TARJETA";
  discount: number; // centavos
  items: [string, number][];
  cancelled?: boolean;
};

const sampleSales: SeedSale[] = [
  { daysAgo: 0, hour: 9, minute: 12, payment: "EFECTIVO", discount: 0, items: [["TEC-001", 1], ["ACC-001", 2]] },
  { daysAgo: 0, hour: 10, minute: 5, payment: "TARJETA", discount: 1000000, items: [["TEC-003", 1]] },
  { daysAgo: 0, hour: 11, minute: 42, payment: "TRANSFERENCIA", discount: 0, items: [["AUD-001", 2], ["ACC-002", 1]] },
  { daysAgo: 0, hour: 14, minute: 20, payment: "EFECTIVO", discount: 0, items: [["OFI-003", 5], ["OFI-004", 2]] },
  { daysAgo: 1, hour: 9, minute: 35, payment: "TARJETA", discount: 0, items: [["TEC-002", 2]] },
  { daysAgo: 1, hour: 12, minute: 10, payment: "EFECTIVO", discount: 500000, items: [["AUD-002", 1]] },
  { daysAgo: 1, hour: 16, minute: 45, payment: "TRANSFERENCIA", discount: 0, items: [["ALM-001", 1], ["ACC-001", 1]] },
  { daysAgo: 2, hour: 10, minute: 15, payment: "EFECTIVO", discount: 0, items: [["TEC-004", 1], ["TEC-002", 1]] },
  { daysAgo: 2, hour: 15, minute: 30, payment: "TARJETA", discount: 2000000, items: [["OFI-001", 1]] },
  { daysAgo: 3, hour: 11, minute: 0, payment: "EFECTIVO", discount: 0, items: [["OFI-003", 3], ["ACC-002", 1]] },
  { daysAgo: 3, hour: 17, minute: 20, payment: "TRANSFERENCIA", discount: 0, items: [["TEC-005", 1], ["ACC-001", 2]] },
  { daysAgo: 4, hour: 9, minute: 50, payment: "TARJETA", discount: 0, items: [["TEC-001", 1], ["TEC-002", 1], ["ACC-003", 1]] },
  { daysAgo: 5, hour: 13, minute: 5, payment: "EFECTIVO", discount: 0, items: [["AUD-001", 1]] },
  { daysAgo: 5, hour: 18, minute: 25, payment: "TRANSFERENCIA", discount: 1000000, items: [["OFI-002", 1]] },
  { daysAgo: 6, hour: 10, minute: 40, payment: "TARJETA", discount: 0, items: [["ALM-001", 2]] },
  { daysAgo: 7, hour: 12, minute: 30, payment: "EFECTIVO", discount: 0, items: [["TEC-003", 1], ["ACC-002", 2]] },
  { daysAgo: 8, hour: 9, minute: 15, payment: "TRANSFERENCIA", discount: 0, items: [["AUD-002", 2], ["ACC-001", 1]] },
  { daysAgo: 9, hour: 14, minute: 55, payment: "TARJETA", discount: 0, items: [["OFI-003", 10]] },
  { daysAgo: 10, hour: 11, minute: 25, payment: "EFECTIVO", discount: 500000, items: [["TEC-004", 2]] },
  { daysAgo: 11, hour: 16, minute: 10, payment: "TRANSFERENCIA", discount: 0, items: [["TEC-001", 2], ["ACC-003", 1]] },
  { daysAgo: 12, hour: 10, minute: 5, payment: "TARJETA", discount: 0, items: [["OFI-001", 1], ["OFI-002", 1]] },
  { daysAgo: 13, hour: 13, minute: 40, payment: "EFECTIVO", discount: 0, items: [["AUD-001", 3]] },
  { daysAgo: 15, hour: 9, minute: 30, payment: "TRANSFERENCIA", discount: 0, items: [["TEC-002", 1], ["ACC-002", 1]] },
  { daysAgo: 18, hour: 15, minute: 20, payment: "TARJETA", discount: 0, items: [["TEC-003", 1]], cancelled: true },
  { daysAgo: 21, hour: 11, minute: 45, payment: "EFECTIVO", discount: 0, items: [["OFI-003", 8], ["OFI-004", 3]] },
];

function saleDate(daysAgo: number, hour: number, minute: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date;
}

async function main() {
  console.log("Limpiando datos anteriores...");
  await prisma.stockMovement.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  console.log("Creando usuarios...");
  const admin = await prisma.user.create({
    data: {
      name: "Ana Administradora",
      email: "admin@stockflow.app",
      passwordHash: hashPassword("admin123"),
      role: "ADMIN",
    },
  });

  const seller = await prisma.user.create({
    data: {
      name: "Vendedor Demo",
      email: "vendedor@stockflow.app",
      passwordHash: hashPassword("vendedor123"),
      role: "VENDEDOR",
    },
  });

  await prisma.user.create({
    data: {
      name: "Laura Vendedora",
      email: "laura@stockflow.app",
      passwordHash: hashPassword("vendedor123"),
      role: "VENDEDOR",
    },
  });

  console.log("Creando categorías y productos...");
  const categoryMap = new Map<string, number>();
  for (const name of categories) {
    const category = await prisma.category.create({ data: { name } });
    categoryMap.set(name, category.id);
  }

  const productMap = new Map<
    string,
    { id: number; name: string; salePrice: number; purchasePrice: number; stock: number }
  >();

  for (const product of products) {
    const categoryId = categoryMap.get(product.category);
    if (!categoryId) throw new Error(`Categoría no encontrada: ${product.category}`);

    const created = await prisma.product.create({
      data: {
        sku: product.sku,
        barcode: product.barcode,
        name: product.name,
        categoryId,
        purchasePrice: product.purchasePrice,
        salePrice: product.salePrice,
        stock: product.stock,
        minStock: product.minStock,
      },
    });

    productMap.set(product.sku, {
      id: created.id,
      name: created.name,
      salePrice: created.salePrice,
      purchasePrice: created.purchasePrice,
      stock: created.stock,
    });

    await prisma.stockMovement.create({
      data: {
        productId: created.id,
        type: "ENTRADA",
        quantity: product.stock,
        previousStock: 0,
        newStock: product.stock,
        reason: "Stock inicial del producto",
        userId: admin.id,
        createdAt: saleDate(30, 8, 0),
      },
    });
  }

  console.log("Generando ventas de demostración...");
  let saleIndex = 0;
  for (const seed of sampleSales) {
    saleIndex += 1;
    const createdAt = saleDate(seed.daysAgo, seed.hour, seed.minute);
    const userId = saleIndex % 3 === 0 ? admin.id : seller.id;

    const lines = seed.items.map(([sku, quantity]) => {
      const product = productMap.get(sku);
      if (!product) throw new Error(`Producto no encontrado: ${sku}`);
      return {
        product,
        quantity,
        unitPrice: product.salePrice,
        unitCost: product.purchasePrice,
        lineTotal: product.salePrice * quantity,
      };
    });

    const totals = computeSaleTotals(
      lines.map((line) => ({
        unitPrice: line.unitPrice,
        unitCost: line.unitCost,
        quantity: line.quantity,
      })),
      seed.discount,
      1900,
    );

    const cashReceived =
      seed.payment === "EFECTIVO" ? Math.ceil(totals.total / 1000000) * 1000000 : null;
    const change = cashReceived !== null ? cashReceived - totals.total : null;

    const sale = await prisma.sale.create({
      data: {
        code: `TMP-${randomUUID()}`,
        subtotal: totals.subtotal,
        discount: totals.discount,
        taxRateBp: 1900,
        tax: totals.tax,
        total: totals.total,
        paymentMethod: seed.payment,
        cashReceived,
        change,
        userId,
        createdAt,
        items: {
          create: lines.map((line) => ({
            productId: line.product.id,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            unitCost: line.unitCost,
            lineTotal: line.lineTotal,
          })),
        },
      },
    });

    const code = `V-${String(sale.id).padStart(6, "0")}`;
    await prisma.sale.update({ where: { id: sale.id }, data: { code } });

    for (const line of lines) {
      await prisma.product.update({
        where: { id: line.product.id },
        data: { stock: { decrement: line.quantity } },
      });
      line.product.stock -= line.quantity;

      await prisma.stockMovement.create({
        data: {
          productId: line.product.id,
          type: "SALIDA",
          quantity: line.quantity,
          previousStock: line.product.stock + line.quantity,
          newStock: line.product.stock,
          reason: `Venta ${code}`,
          userId,
          saleId: sale.id,
          createdAt,
        },
      });
    }

    if (seed.cancelled) {
      const cancelledAt = new Date(createdAt.getTime() + 45 * 60 * 1000);

      for (const line of lines) {
        await prisma.product.update({
          where: { id: line.product.id },
          data: { stock: { increment: line.quantity } },
        });
        line.product.stock += line.quantity;

        await prisma.stockMovement.create({
          data: {
            productId: line.product.id,
            type: "ENTRADA",
            quantity: line.quantity,
            previousStock: line.product.stock - line.quantity,
            newStock: line.product.stock,
            reason: `Anulación ${code}: el cliente cambió de opinión`,
            userId: admin.id,
            saleId: sale.id,
            createdAt: cancelledAt,
          },
        });
      }

      await prisma.sale.update({
        where: { id: sale.id },
        data: {
          status: "ANULADA",
          cancelReason: "El cliente cambió de opinión",
          cancelledAt,
        },
      });
    }
  }

  console.log("Ajustando stock para demostrar alertas...");
  const lowStockAdjustments: [string, number, string][] = [
    ["TEC-002", 3, "Ajuste de demostración: inventario bajo"],
    ["TEC-005", 2, "Ajuste de demostración: inventario bajo"],
    ["OFI-004", 1, "Ajuste de demostración: inventario bajo"],
    ["ACC-003", 4, "Ajuste de demostración: inventario bajo"],
  ];

  for (const [sku, newStock, reason] of lowStockAdjustments) {
    const product = productMap.get(sku);
    if (!product) continue;

    const previous = product.stock;
    if (previous === newStock) continue;

    await prisma.product.update({
      where: { id: product.id },
      data: { stock: newStock },
    });

    await prisma.stockMovement.create({
      data: {
        productId: product.id,
        type: "AJUSTE",
        quantity: newStock - previous,
        previousStock: previous,
        newStock,
        reason,
        userId: admin.id,
        createdAt: saleDate(1, 18, 0),
      },
    });

    product.stock = newStock;
  }

  const [productCount, saleCount, movementCount] = await Promise.all([
    prisma.product.count(),
    prisma.sale.count(),
    prisma.stockMovement.count(),
  ]);

  console.log("\nSeed completado:");
  console.log(`  Productos: ${productCount}`);
  console.log(`  Ventas: ${saleCount}`);
  console.log(`  Movimientos: ${movementCount}`);
  console.log("\nCredenciales de acceso:");
  console.log("  Administrador: admin@stockflow.app / admin123");
  console.log("  Vendedor:      vendedor@stockflow.app / vendedor123");
}

main()
  .catch((error) => {
    console.error("Error ejecutando el seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
