import { z } from "zod";
import { PAYMENT_METHODS } from "@/lib/constants";

const money = z
  .number({ invalid_type_error: "Debe ser un número" })
  .finite("Debe ser un número válido")
  .min(0, "No puede ser negativo")
  .max(1_000_000_000, "El valor es demasiado alto");

const integer = z
  .number({ invalid_type_error: "Debe ser un número" })
  .int("Debe ser un número entero")
  .min(0, "No puede ser negativo")
  .max(1_000_000, "El valor es demasiado alto");

const optionalText = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().max(60, "Máximo 60 caracteres").nullable().optional(),
);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo electrónico inválido"),
  password: z.string().min(1, "La contraseña es obligatoria").max(200),
});

export const productCreateSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, "El SKU debe tener al menos 2 caracteres")
    .max(40, "El SKU es demasiado largo")
    .regex(/^[A-Za-z0-9._-]+$/, "Solo letras, números, punto, guion y guion bajo"),
  barcode: optionalText,
  name: z.string().trim().min(2, "El nombre es obligatorio").max(120, "Nombre demasiado largo"),
  categoryId: z.coerce.number().int().positive("Selecciona una categoría"),
  purchasePrice: money,
  salePrice: money,
  stock: integer,
  minStock: integer,
});

export const productUpdateSchema = productCreateSchema
  .omit({ stock: true })
  .partial()
  .extend({
    active: z.boolean().optional(),
  });

export const categorySchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio").max(60, "Nombre demasiado largo"),
});

export const movementSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("ENTRADA"),
    productId: z.coerce.number().int().positive(),
    quantity: integer.refine((value) => value > 0, "La cantidad debe ser mayor que cero"),
    reason: z.string().trim().max(200).optional().default("Reposición de stock"),
  }),
  z.object({
    type: z.literal("SALIDA"),
    productId: z.coerce.number().int().positive(),
    quantity: integer.refine((value) => value > 0, "La cantidad debe ser mayor que cero"),
    reason: z.string().trim().max(200).optional().default("Salida manual de stock"),
  }),
  z.object({
    type: z.literal("AJUSTE"),
    productId: z.coerce.number().int().positive(),
    newStock: integer,
    reason: z.string().trim().min(3, "Indica el motivo del ajuste").max(200),
  }),
]);

export const saleSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        quantity: z.coerce
          .number()
          .int("La cantidad debe ser entera")
          .positive("La cantidad debe ser mayor que cero")
          .max(10_000, "Cantidad demasiado alta"),
      }),
    )
    .min(1, "Agrega al menos un producto")
    .max(100, "Demasiados productos en una sola venta"),
  paymentMethod: z.enum(PAYMENT_METHODS),
  discount: money.optional().default(0),
  taxRateBp: z.coerce.number().int().min(0).max(5000).optional().default(1900),
  cashReceived: money.optional(),
});

export const cancelSaleSchema = z.object({
  reason: z.string().trim().min(3, "Indica el motivo de la anulación").max(200),
});

export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type SaleInput = z.infer<typeof saleSchema>;
