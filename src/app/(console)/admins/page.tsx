import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { AdminsView } from "@/features/admins/components/admins-view";

export const metadata: Metadata = { title: "Platform Admins" };

export default function Page() {
  // useSearchParams (list filters / ?id=) needs a Suspense boundary in a static export.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminsView />
    </Suspense>
  );
}
