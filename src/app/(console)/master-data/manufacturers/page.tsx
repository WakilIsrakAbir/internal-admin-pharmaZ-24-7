import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { MasterDataView } from "@/features/master-data/components/master-data-view";

export const metadata: Metadata = { title: "Manufacturers" };

export default function Page() {
  // useSearchParams (list filters / ?id=) needs a Suspense boundary in a static export.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MasterDataView resourceKey="manufacturers" />
    </Suspense>
  );
}
