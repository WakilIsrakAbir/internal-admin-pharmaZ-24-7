"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Row height used until a real row has been measured (one-line cells with py-2.5). */
export const FALLBACK_ROW_HEIGHT = 45;
const FALLBACK_HEAD_HEIGHT = 37;
const FALLBACK_FOOTER_HEIGHT = 49;
export const MIN_FIT_ROWS = 5;
export const MAX_FIT_ROWS = 100;

/** How many rows of `rowHeight` fit in `available` pixels (clamped to `[min, max]`). */
export function fitRows(available: number, rowHeight: number, min = MIN_FIT_ROWS, max = MAX_FIT_ROWS): number {
  if (!Number.isFinite(available) || rowHeight <= 0) return min;
  return Math.min(max, Math.max(min, Math.floor(available / rowHeight)));
}

function availableBelowTop(element: HTMLElement, main: HTMLElement, content: HTMLElement | null): number {
  const top = element.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
  const paddingBottom = content ? parseFloat(getComputedStyle(content).paddingBottom) || 0 : 0;
  return main.clientHeight - top - paddingBottom - 2; // 2px: container frame borders
}

/** First guess before the table is on screen: window height minus the usual chrome above/below it. */
function estimate() {
  return typeof window === "undefined" ? 10 : fitRows(window.innerHeight - 330, FALLBACK_ROW_HEIGHT);
}

/**
 * Number of rows that fit inside a non-table container (such as Overview's Recent companies list)
 * between the container's top and the bottom of `<main>`, clamped to `[min, max]`.
 */
export function useFitAreaRows({
  min = MIN_FIT_ROWS,
  max = MAX_FIT_ROWS,
  fallbackRowHeight = FALLBACK_ROW_HEIGHT,
  itemSelector = "li",
}: {
  min?: number;
  max?: number;
  fallbackRowHeight?: number;
  itemSelector?: string;
} = {}) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [rows, setRows] = useState(min);
  const rowHeight = useRef<number | null>(null);
  const ref = useCallback((node: HTMLElement | null) => setElement(node), []);

  useEffect(() => {
    const main = element?.closest("main");
    if (!element || !main) return;
    const content = main.firstElementChild as HTMLElement | null;
    let frame = 0;

    const measure = () => {
      const firstItem = element.querySelector(itemSelector);
      if (rowHeight.current === null && firstItem) {
        const measured = firstItem.getBoundingClientRect().height;
        if (measured > 0) rowHeight.current = measured;
      }
      const available = availableBelowTop(element, main, content);
      setRows(fitRows(available, rowHeight.current ?? fallbackRowHeight, min, max));
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(main);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [element, fallbackRowHeight, itemSelector, max, min]);

  return [rows, ref] as const;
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
      const head = element.querySelector("thead")?.getBoundingClientRect().height || FALLBACK_HEAD_HEIGHT;
      const footer = element.querySelector("[data-slot=pagination]")?.getBoundingClientRect().height || FALLBACK_FOOTER_HEIGHT;
      const available = availableBelowTop(element, main, content) - head - footer;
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
