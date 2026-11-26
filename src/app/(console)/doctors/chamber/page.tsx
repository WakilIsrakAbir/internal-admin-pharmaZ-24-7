import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { CreateChamberView } from "@/features/doctors/components/create-chamber-view";

export const metadata: Metadata = { title: "Create chamber" };

export default function Page() {
  // useSearchParams (?id=) needs a Suspense boundary in a static export.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CreateChamberView />
    </Suspense>
  );
}
