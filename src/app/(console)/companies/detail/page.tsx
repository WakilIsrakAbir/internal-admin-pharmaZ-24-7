import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { CompanyDetailView } from "@/features/companies/components/company-detail-view";

export const metadata: Metadata = { title: "Company" };

export default function Page() {
  // useSearchParams (list filters / ?id=) needs a Suspense boundary in a static export.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CompanyDetailView />
    </Suspense>
  );
}
