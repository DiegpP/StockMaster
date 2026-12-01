import { invalidateApiCache } from "@/lib/api-cache";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

type ApiEnvelope<T> = {
  ok: boolean;
  data?: T;
  error?: string;
  details?: unknown;
};

export async function apiFetch<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (response.status === 401 && typeof window !== "undefined") {
    invalidateApiCache();
    window.location.href = "/login";
  }

  if (!response.ok || !payload?.ok) {
    throw new ApiError(
      payload?.error ?? `Error ${response.status}. Intenta nuevamente.`,
      response.status,
      payload?.details,
    );
  }

  return payload.data as T;
}

export function postJson<T>(url: string, body: unknown): Promise<T> {
  return apiFetch<T>(url, { method: "POST", body: JSON.stringify(body) }).then(
    (result) => {
      invalidateApiCache();
      return result;
    },
  );
}

export function patchJson<T>(url: string, body: unknown): Promise<T> {
  return apiFetch<T>(url, { method: "PATCH", body: JSON.stringify(body) }).then(
    (result) => {
      invalidateApiCache();
      return result;
    },
  );
}

export function deleteJson<T>(url: string): Promise<T> {
  return apiFetch<T>(url, { method: "DELETE" }).then((result) => {
    invalidateApiCache();
    return result;
  });
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Ocurrió un error inesperado.";
}

/** Extrae el primer mensaje de validación de Zod si está disponible. */
export function detailedErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.details && typeof error.details === "object") {
    const details = error.details as {
      fieldErrors?: Record<string, string[] | undefined>;
      formErrors?: string[];
    };
    const fieldError = details.fieldErrors
      ? Object.values(details.fieldErrors).flat().find(Boolean)
      : undefined;
    if (fieldError) return fieldError;
    if (details.formErrors?.length) return details.formErrors[0];
  }
  return errorMessage(error);
}

export function downloadFile(url: string): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
