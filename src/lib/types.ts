import type { Role } from "@/lib/constants";

export type UserDTO = {
  id: number;
  name: string;
  email: string;
  role: Role;
};

export type CategoryDTO = {
  id: number;
  name: string;
  productCount?: number;
};

export type ProductDTO = {
  id: number;
  sku: string;
  barcode: string | null;
  name: string;
  categoryId: number;
  categoryName: string;
  purchasePrice?: number;
  salePrice: number;
  stock: number;
  minStock: number;
  active: boolean;
  lowStock: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MovementDTO = {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  type: "ENTRADA" | "SALIDA" | "AJUSTE";
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string | null;
  userName: string | null;
  saleCode: string | null;
  createdAt: string;
};

export type SaleItemDTO = {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  lineTotal: number;
};

export type SaleDTO = {
  id: number;
  code: string;
  subtotal: number;
  discount: number;
  taxRateBp: number;
  tax: number;
  total: number;
  paymentMethod: "EFECTIVO" | "TRANSFERENCIA" | "TARJETA";
  status: "COMPLETADA" | "ANULADA";
  cashReceived: number | null;
  change: number | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  createdAt: string;
  userName: string;
  itemCount: number;
  items: SaleItemDTO[];
};

export type TopProductDTO = {
  productId: number;
  name: string;
  sku: string;
  quantity: number;
  revenue: number;
  margin?: number;
};

export type DailyPointDTO = {
  date: string;
  label: string;
  revenue: number;
  sales: number;
  margin?: number;
};

export type DashboardDTO = {
  role: Role;
  stats: {
    todayRevenue: number;
    todaySales: number;
    monthRevenue: number;
    monthSales: number;
    monthMargin?: number;
    inventoryValue?: number;
    inventoryUnits: number;
    productCount: number;
    lowStockCount: number;
    avgTicket: number;
  };
  lowStock: ProductDTO[];
  recentSales: SaleDTO[];
  topProducts: TopProductDTO[];
  daily: DailyPointDTO[];
};

export type ReportSummaryDTO = {
  from: string;
  to: string;
  totals: {
    revenue: number;
    sales: number;
    units: number;
    discount: number;
    tax: number;
    cost: number;
    margin: number;
    avgTicket: number;
    cancelledSales: number;
    cancelledTotal: number;
  };
  daily: DailyPointDTO[];
  topProducts: TopProductDTO[];
  payments: { method: string; count: number; total: number }[];
};

/* ------------------------------ Paginación ------------------------------ */

export type PageMetaDTO = {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type PaginatedDTO<T, S = unknown> = {
  items: T[];
  meta: PageMetaDTO;
  summary: S;
};

export type ProductSummaryDTO = {
  active: number;
  archived: number;
  lowStock: number;
  units: number;
  /** Solo se incluye para administradores. */
  inventoryValue?: number;
};

export type SaleSummaryDTO = {
  total: number;
  completed: number;
  cancelled: number;
  revenue: number;
  cancelledTotal: number;
  units: number;
};

export type MovementSummaryDTO = {
  total: number;
  entries: number;
  exits: number;
  adjustments: number;
};

