import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/feedback/skeletons";
import { MedicinesView } from "@/features/medicines/components/medicines-view";

export const metadata: Metadata = { title: "Medicine" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MedicinesView />
    </Suspense>
  );
}
