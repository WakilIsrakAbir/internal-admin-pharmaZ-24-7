import { cn } from "@/lib/utils";

/** PharmaZ247 Admin mark: a medical cross in a rounded teal square. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path
        d="M13.25 8.5h5.5v4.75h4.75v5.5h-4.75v4.75h-5.5v-4.75H8.5v-5.5h4.75z"
        className="fill-primary-foreground"
      />
    </svg>
  );
}
