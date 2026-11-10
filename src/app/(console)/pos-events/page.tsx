import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { PosEventsView } from "@/features/pos-events/components/pos-events-view";

export const metadata: Metadata = { title: "POS Events" };

export default function Page() {
  // Filters live in the URL (useSearchParams), which needs a Suspense boundary in a static export.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PosEventsView />
    </Suspense>
  );
}
