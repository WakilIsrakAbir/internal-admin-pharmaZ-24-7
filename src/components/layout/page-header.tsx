"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Page title row. With a `back` link or a `toolbar` (a list's search and filters) it is sticky:
 * it stays pinned to the top of the content area while the page scrolls (gaining a hairline and
 * shadow once content passes under it), so Back, search and the page actions are always in
 * reach. It publishes its height as `--page-header-height` on <main> for other sticky elements
 * to sit below it.
 */
export function PageHeader({
  title,
  description,
  actions,
  back,
  meta,
  leading,
  toolbar,
  sticky = Boolean(back || toolbar),
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
  /** Small line under the title (status badges, ids). */
  meta?: React.ReactNode;
  /** Shown left of the title (e.g. an avatar). */
  leading?: React.ReactNode;
  /** Search / filter row under the title (list pages); pinned together with the title. */
  toolbar?: React.ReactNode;
  sticky?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const header = ref.current;
    const main = header?.closest("main");
    if (!sticky || !header || !main) return;
    const onScroll = () => setStuck(main.scrollTop > 4);
    const frame = requestAnimationFrame(onScroll);
    main.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(() => main.style.setProperty("--page-header-height", `${header.offsetHeight}px`));
    observer.observe(header);
    return () => {
      cancelAnimationFrame(frame);
      main.removeEventListener("scroll", onScroll);
      observer.disconnect();
      main.style.removeProperty("--page-header-height");
    };
  }, [sticky]);

  return (
    <header
      ref={ref}
      data-stuck={stuck || undefined}
      className={cn(
        "mb-6 flex flex-col gap-3",
        // Bleed over the content padding (see AppShell) so the pinned bar spans the full width.
        sticky &&
          "sticky top-0 z-30 -mx-4 -mt-4 bg-canvas px-4 pt-4 pb-4 transition-shadow sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-6 lg:-mx-8 lg:px-8",
        sticky && stuck && "border-b shadow-[0_6px_16px_-12px_rgb(0_0_0/0.25)]",
        // With a toolbar the table follows closely: 12px below the search row.
        toolbar && (sticky ? "mb-0 pb-3" : "mb-3"),
        className,
      )}
    >
      {back && (
        <Link
          href={back.href}
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeftIcon className="size-3.5" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          {leading}
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">{title}</h1>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
            {meta && <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">{meta}</div>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {toolbar && <div className="mt-1">{toolbar}</div>}
    </header>
  );
}
