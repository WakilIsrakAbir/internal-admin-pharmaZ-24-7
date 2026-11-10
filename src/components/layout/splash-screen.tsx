import { Spinner } from "@/components/ui/spinner";
import { BrandMark } from "./brand-mark";

export function SplashScreen({ message = "Loading…" }: { message?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-canvas">
      <BrandMark className="size-12" />
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        {message}
      </div>
    </div>
  );
}
