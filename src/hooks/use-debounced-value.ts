"use client";

import { useEffect, useState } from "react";

/**
 * Retrasa la propagación de un valor para evitar filtrados costosos en cada
 * pulsación. El input mantiene su valor inmediato; la lista usa el valor diferido.
 */
export function useDebouncedValue<T>(value: T, delay = 175): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timeout);
  }, [value, delay]);

  return debounced;
}
