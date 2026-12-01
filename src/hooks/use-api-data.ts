"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/client";
import {
  isApiCacheFresh,
  readApiCache,
  writeApiCache,
} from "@/lib/api-cache";

export { invalidateApiCache } from "@/lib/api-cache";

/**
 * GET con caché compartida entre vistas.
 * - Si hay datos en caché fresca (30 s), se muestran al instante sin red.
 * - Si están vencidos, se muestran y se revalidan en segundo plano.
 * - `reload()` siempre golpea la red (se usa tras mutaciones).
 */
export function useApiData<T>(url: string | null) {
  const [data, setData] = useState<T | null>(() =>
    url ? (readApiCache<T>(url, true) ?? null) : null,
  );
  const [loading, setLoading] = useState(
    () => Boolean(url) && !readApiCache<T>(url as string, true),
  );
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const request = useCallback(
    async (target: string, showSpinner: boolean) => {
      // Cancela la petición anterior: al cambiar filtros rápido, una respuesta
      // vieja no debe sobrescribir los datos del filtro actual.
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      if (showSpinner) setLoading(true);

      try {
        const result = await apiFetch<T>(target, { signal: controller.signal });
        if (controller.signal.aborted) return;
        writeApiCache(target, result);
        if (mounted.current) {
          setData(result);
          setError(null);
        }
      } catch (requestError) {
        if (controller.signal.aborted) return;
        if (mounted.current) setError(errorMessage(requestError));
      } finally {
        if (mounted.current && !controller.signal.aborted) setLoading(false);
      }
    },
    [],
  );

  const reload = useCallback(async () => {
    if (!url) {
      controllerRef.current?.abort();
      setLoading(false);
      return;
    }
    await request(url, true);
  }, [request, url]);

  useEffect(() => {
    controllerRef.current?.abort();

    if (!url) {
      setLoading(false);
      return;
    }

    const cached = readApiCache<T>(url, true);
    if (cached !== undefined) {
      setData(cached);
      setError(null);
    }

    if (isApiCacheFresh(url)) {
      setLoading(false);
      return;
    }

    // Con datos viejos se revalida sin spinner; sin datos, se muestra carga.
    void request(url, cached === undefined);

    return () => controllerRef.current?.abort();
  }, [request, url]);

  return { data, loading, error, reload, setData };
}
