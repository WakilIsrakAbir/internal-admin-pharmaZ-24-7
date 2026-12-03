import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { MedicineDetailView } from "@/features/medicines/components/medicine-detail-view";

export const metadata: Metadata = { title: "Medicine Details" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MedicineDetailView />
    </Suspense>
  );
}
