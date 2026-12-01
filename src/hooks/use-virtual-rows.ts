"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Virtualización ligera para tablas de alto fijo.
 *
 * Se activa solo cuando las filas superan el viewport; con páginas pequeñas no
 * cambia nada. Las filas fuera de la ventana se reemplazan por dos celdas
 * espaciadoras con la altura acumulada, así el scroll conserva su tamaño real.
 */
export function useVirtualRows(
  rowCount: number,
  rowHeight = 57,
  viewport = 640,
  overscan = 6,
  minRows = 100,
) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const enabled = rowCount >= minRows;

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setScrollTop(element.scrollTop);
      });
    };

    element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      element.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enabled]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setScrollTop(0);
  }, [rowCount]);

  if (!enabled) {
    return {
      scrollRef,
      enabled,
      start: 0,
      end: rowCount,
      paddingTop: 0,
      paddingBottom: 0,
      maxHeight: undefined as number | undefined,
    };
  }

  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const visible = Math.ceil(viewport / rowHeight) + overscan * 2;
  const end = Math.min(rowCount, start + visible);

  return {
    scrollRef,
    enabled,
    start,
    end,
    paddingTop: start * rowHeight,
    paddingBottom: (rowCount - end) * rowHeight,
    maxHeight: viewport,
  };
}
