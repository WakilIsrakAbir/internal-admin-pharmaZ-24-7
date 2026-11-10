import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { CompaniesListView } from "@/features/companies/components/companies-list-view";

export const metadata: Metadata = { title: "Companies" };

export default function Page() {
  // useSearchParams (list filters / ?id=) needs a Suspense boundary in a static export.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CompaniesListView />
    </Suspense>
  );
}
