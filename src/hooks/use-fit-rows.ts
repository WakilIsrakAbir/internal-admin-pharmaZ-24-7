"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Row height used until a real row has been measured (one-line cells with py-2.5). */
export const FALLBACK_ROW_HEIGHT = 45;
const FALLBACK_HEAD_HEIGHT = 37;
const FALLBACK_FOOTER_HEIGHT = 49;
export const MIN_FIT_ROWS = 5;
export const MAX_FIT_ROWS = 100;

/** How many rows of `rowHeight` fit in `available` pixels (at least 5, at most 100). */
export function fitRows(available: number, rowHeight: number): number {
  if (!Number.isFinite(available) || rowHeight <= 0) return MIN_FIT_ROWS;
  return Math.min(MAX_FIT_ROWS, Math.max(MIN_FIT_ROWS, Math.floor(available / rowHeight)));
}

/** First guess before the table is on screen: window height minus the usual chrome above/below it. */
function estimate() {
  return typeof window === "undefined" ? 10 : fitRows(window.innerHeight - 330, FALLBACK_ROW_HEIGHT);
}

/**
 * Number of table rows that fit between the table's top and the bottom of the content area, so
 * a list page doesn't need to scroll. Returns `[rows, tableRef]`: attach `tableRef` to the element
 * that wraps the DataTable (its
 * header row and pagination footer are measured too). Re-measures when the window or the content
 * area changes size. The row height is measured once from the first rendered rows (the tallest
 * one), so a page of different data can't make the count flip back and forth.
 */
export function useFitRows() {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [rows, setRows] = useState(estimate);
  const rowHeight = useRef<number | null>(null);
  const ref = useCallback((node: HTMLElement | null) => setElement(node), []);

  useEffect(() => {
    const main = element?.closest("main");
    if (!element || !main) return;
    const content = main.firstElementChild as HTMLElement | null;
    let frame = 0;

    const measure = () => {
      const bodyRows = [...element.querySelectorAll("tbody tr")];
      if (rowHeight.current === null && bodyRows.length > 0) {
        rowHeight.current = Math.max(...bodyRows.map((row) => row.getBoundingClientRect().height));
      }
      const top = element.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
      const paddingBottom = content ? parseFloat(getComputedStyle(content).paddingBottom) || 0 : 0;
      const head = element.querySelector("thead")?.getBoundingClientRect().height || FALLBACK_HEAD_HEIGHT;
      const footer = element.querySelector("[data-slot=pagination]")?.getBoundingClientRect().height || FALLBACK_FOOTER_HEIGHT;
      const available = main.clientHeight - top - paddingBottom - head - footer - 2; // 2px: table frame borders
      setRows(fitRows(available, rowHeight.current ?? FALLBACK_ROW_HEIGHT));
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(main);
    if (content) observer.observe(content);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [element]);

  return [rows, ref] as const;
}
