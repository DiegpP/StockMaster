const dateFormatter = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const shortDateFormatter = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "short",
});

export function startOfDay(date: Date = new Date()): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function endOfDay(date: Date = new Date()): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

export function startOfMonth(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}

export function endOfMonth(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/** Clave local YYYY-MM-DD, usada para agrupar métricas por día. */
export function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDate(value: Date | string): string {
  return dateFormatter.format(new Date(value));
}

export function formatDateTime(value: Date | string): string {
  return dateTimeFormatter.format(new Date(value));
}

export function formatShortDate(value: Date | string): string {
  return shortDateFormatter.format(new Date(value));
}

export function toInputDate(value: Date): string {
  return dateKey(value);
}

/**
 * Interpreta los parámetros `from` y `to` (YYYY-MM-DD) como rango local.
 * Si no se reciben, usa el mes en curso.
 */
export function parseDateRange(
  from?: string | null,
  to?: string | null,
): { from: Date; to: Date; error?: string } {
  const fallbackFrom = startOfMonth();
  const fallbackTo = endOfDay();

  const parse = (value: string, end: boolean): Date | null => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T${end ? "23:59:59.999" : "00:00:00"}`);
    return Number.isNaN(date.getTime()) ? null : date;
  };

  let start = fallbackFrom;
  let end = fallbackTo;

  if (from) {
    const parsed = parse(from, false);
    if (!parsed) return { from: fallbackFrom, to: fallbackTo, error: "Fecha inicial inválida." };
    start = parsed;
  }

  if (to) {
    const parsed = parse(to, true);
    if (!parsed) return { from: fallbackFrom, to: fallbackTo, error: "Fecha final inválida." };
    end = parsed;
  }

  if (start > end) {
    return { from: fallbackFrom, to: fallbackTo, error: "La fecha inicial no puede ser mayor que la final." };
  }

  return { from: start, to: end };
}
