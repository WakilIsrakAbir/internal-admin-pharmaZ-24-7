import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { DoctorsView } from "@/features/doctors/components/doctors-view";

export const metadata: Metadata = { title: "Doctors" };

export default function Page() {
  // useSearchParams (list filters) needs a Suspense boundary in a static export.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DoctorsView />
    </Suspense>
  );
}
