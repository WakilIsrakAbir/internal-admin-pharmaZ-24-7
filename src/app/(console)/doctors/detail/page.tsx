import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { DoctorDetailView } from "@/features/doctors/components/doctor-detail-view";

export const metadata: Metadata = { title: "Doctor" };

export default function Page() {
  // useSearchParams (?id=) needs a Suspense boundary in a static export.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DoctorDetailView />
    </Suspense>
  );
}
